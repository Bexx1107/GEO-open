import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { query, queryOne } from '@/lib/db/pool';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Unified local analytics & logs endpoint for GEO-open.
 * Aggregates api_call_logs, monitoring_runs, and audit_log with per-engine
 * cost, latency, token usage, and failure breakdowns.
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type') || 'all'; // 'all' | 'api' | 'monitoring' | 'audit'
    const status = searchParams.get('status') || 'all'; // 'all' | 'success' | 'failed'
    const engine = searchParams.get('engine') || 'all';
    const search = (searchParams.get('search') || '').trim();
    const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '100', 10) || 100, 1), 500);

    const noStoreHeaders = {
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
    };

    const [auditCountRow, apiStatsRow, monCountRow, byEngineRows] = await Promise.all([
      queryOne<{ count: string }>('SELECT count(*)::text AS count FROM audit_log').catch(() => ({ count: '0' })),
      queryOne<{
        total: string;
        failed: string;
        total_cost: string;
        total_in: string;
        total_out: string;
        avg_latency: string;
      }>(
        `SELECT count(*)::text AS total,
                count(*) FILTER (WHERE status = 'failed')::text AS failed,
                COALESCE(sum(cost_usd), 0)::text AS total_cost,
                COALESCE(sum(tokens_in), 0)::text AS total_in,
                COALESCE(sum(tokens_out), 0)::text AS total_out,
                COALESCE(avg(latency_ms), 0)::text AS avg_latency
         FROM api_call_logs`
      ).catch(() => ({ total: '0', failed: '0', total_cost: '0', total_in: '0', total_out: '0', avg_latency: '0' })),
      queryOne<{ count: string }>('SELECT count(*)::text AS count FROM monitoring_runs').catch(() => ({ count: '0' })),
      query<{
        engine: string;
        calls: string;
        failed: string;
        cost_usd: string;
        tokens_in: string;
        tokens_out: string;
        avg_latency_ms: string;
      }>(
        `SELECT engine,
                count(*)::text AS calls,
                count(*) FILTER (WHERE status = 'failed')::text AS failed,
                COALESCE(sum(cost_usd), 0)::text AS cost_usd,
                COALESCE(sum(tokens_in), 0)::text AS tokens_in,
                COALESCE(sum(tokens_out), 0)::text AS tokens_out,
                COALESCE(avg(latency_ms), 0)::text AS avg_latency_ms
         FROM api_call_logs
         GROUP BY engine
         ORDER BY sum(cost_usd) DESC, count(*) DESC`
      ).catch(() => []),
    ]);

    const apiTotal = Number(apiStatsRow?.total || 0);
    const apiFailed = Number(apiStatsRow?.failed || 0);

    const summary = {
      totalAudits: Number(auditCountRow?.count || 0),
      totalApiCalls: apiTotal,
      failedApiCalls: apiFailed,
      apiFailRate: apiTotal > 0 ? Math.round((apiFailed / apiTotal) * 1000) / 10 : 0,
      totalApiCostUsd: Math.round(Number(apiStatsRow?.total_cost || 0) * 10000) / 10000,
      totalTokensIn: Number(apiStatsRow?.total_in || 0),
      totalTokensOut: Number(apiStatsRow?.total_out || 0),
      avgLatencyMs: Math.round(Number(apiStatsRow?.avg_latency || 0)),
      monitoringRunsCount: Number(monCountRow?.count || 0),
    };

    const byEngine = byEngineRows.map((r) => {
      const calls = Number(r.calls || 0);
      const failed = Number(r.failed || 0);
      return {
        engine: r.engine,
        calls,
        failed,
        failRate: calls > 0 ? Math.round((failed / calls) * 1000) / 10 : 0,
        costUsd: Math.round(Number(r.cost_usd || 0) * 10000) / 10000,
        tokensIn: Number(r.tokens_in || 0),
        tokensOut: Number(r.tokens_out || 0),
        avgLatencyMs: Math.round(Number(r.avg_latency_ms || 0)),
      };
    });

    let apiLogs: any[] = [];
    let monitoringLogs: any[] = [];
    let auditLogs: any[] = [];

    if (type === 'all' || type === 'api') {
      const where: string[] = [];
      const params: unknown[] = [];

      if (status === 'success' || status === 'failed') {
        params.push(status);
        where.push(`status = $${params.length}`);
      }
      if (engine && engine !== 'all') {
        params.push(engine);
        where.push(`engine = $${params.length}`);
      }
      if (search) {
        params.push(`%${search}%`);
        where.push(`(target_domain ILIKE $${params.length} OR model ILIKE $${params.length} OR error_message ILIKE $${params.length} OR prompt_text ILIKE $${params.length})`);
      }

      let sql = `
        SELECT id, ts, engine, model, status, error_message, prompt_text,
               target_domain, cost_usd, tokens_in, tokens_out, latency_ms, audit_id
        FROM api_call_logs
      `;
      if (where.length > 0) sql += ` WHERE ${where.join(' AND ')}`;
      params.push(limit);
      sql += ` ORDER BY ts DESC LIMIT $${params.length}`;

      const rows = await query(sql, params).catch(() => []);
      apiLogs = rows.map((r: any) => ({
        id: r.id,
        timestamp: r.ts ? new Date(r.ts).toISOString() : new Date().toISOString(),
        engine: r.engine,
        model: r.model || '',
        status: r.status,
        errorMessage: r.error_message || undefined,
        promptText: r.prompt_text || undefined,
        targetDomain: r.target_domain || undefined,
        costUsd: Number(r.cost_usd || 0),
        tokensIn: Number(r.tokens_in || 0),
        tokensOut: Number(r.tokens_out || 0),
        latencyMs: Number(r.latency_ms || 0),
        auditId: r.audit_id || undefined,
      }));
    }

    if (type === 'all' || type === 'monitoring') {
      const rows = await query(
        `SELECT m.id, m.company_id, m.ts, m.score, m.cost_usd,
                m.data->>'status' AS status,
                c.data->>'name' AS company_name,
                c.data->>'domain' AS company_domain
         FROM monitoring_runs m
         LEFT JOIN companies c ON c.id = m.company_id
         ORDER BY m.ts DESC LIMIT $1`,
        [limit]
      ).catch(() => []);
      monitoringLogs = rows.map((r: any) => ({
        id: r.id,
        ts: r.ts ? new Date(r.ts).toISOString() : new Date().toISOString(),
        companyId: r.company_id,
        companyName: r.company_name || 'Unknown site',
        companyDomain: r.company_domain || null,
        score: r.score !== null ? Number(r.score) : null,
        costUsd: Number(r.cost_usd || 0),
        status: r.status || 'done',
      }));
    }

    if (type === 'all' || type === 'audit') {
      const params: unknown[] = [];
      let sql = `SELECT id::text, ts, actor_id, action, target, meta FROM audit_log`;
      if (search) {
        params.push(`%${search}%`);
        sql += ` WHERE (action ILIKE $1 OR target ILIKE $1)`;
      }
      params.push(limit);
      sql += ` ORDER BY ts DESC LIMIT $${params.length}`;

      const rows = await query(sql, params).catch(() => []);
      auditLogs = rows.map((r: any) => ({
        id: String(r.id),
        ts: r.ts ? new Date(r.ts).toISOString() : new Date().toISOString(),
        actor: r.actor_id === 'system_cron' ? 'Cron' : 'Local Operator',
        action: r.action,
        target: r.target || null,
        meta: r.meta || {},
      }));
    }

    return NextResponse.json(
      { summary, byEngine, apiLogs, monitoringLogs, auditLogs },
      { headers: noStoreHeaders }
    );
  } catch (err) {
    console.error('[api/logs] error:', err);
    return NextResponse.json({ error: 'Failed to load logs' }, { status: 500 });
  }
}
