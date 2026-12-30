'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshCw,
  Search,
  AlertCircle,
  CheckCircle2,
  Activity,
  DollarSign,
  Clock,
  Terminal,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { ClayCard } from '@/components/clay';

interface LogsResponse {
  summary: {
    totalAudits: number;
    totalApiCalls: number;
    failedApiCalls: number;
    apiFailRate: number;
    totalApiCostUsd: number;
    totalTokensIn: number;
    totalTokensOut: number;
    avgLatencyMs: number;
    monitoringRunsCount: number;
  };
  byEngine: {
    engine: string;
    calls: number;
    failed: number;
    failRate: number;
    costUsd: number;
    tokensIn: number;
    tokensOut: number;
    avgLatencyMs: number;
  }[];
  apiLogs: {
    id: string;
    timestamp: string;
    engine: string;
    model: string;
    status: string;
    errorMessage?: string;
    promptText?: string;
    targetDomain?: string;
    costUsd: number;
    tokensIn: number;
    tokensOut: number;
    latencyMs: number;
    auditId?: string;
  }[];
  monitoringLogs: {
    id: string;
    ts: string;
    companyName: string;
    companyDomain: string | null;
    score: number | null;
    costUsd: number;
    status: string;
  }[];
  auditLogs: {
    id: string;
    ts: string;
    actor: string;
    action: string;
    target: string | null;
    meta: Record<string, any>;
  }[];
}

function fmtTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('en-GB', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function AnalyticsLogsPanel() {
  const [data, setData] = useState<LogsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [logTab, setLogTab] = useState<'api' | 'monitoring' | 'audit'>('api');
  const [statusFilter, setStatusFilter] = useState<'all' | 'success' | 'failed'>('all');
  const [engineFilter, setEngineFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        type: 'all',
        status: statusFilter,
        engine: engineFilter,
        limit: '150',
      });
      if (search.trim()) qs.set('search', search.trim());
      const res = await fetch(`/api/logs?${qs.toString()}`, { cache: 'no-store' });
      const json = await res.json();
      if (res.ok) setData(json);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, engineFilter, search]);

  useEffect(() => {
    load();
  }, [load]);

  const s = data?.summary;
  const engines = (data?.byEngine || []).map((e) => e.engine);

  return (
    <div className="flex flex-col gap-5 w-full">
      {/* ── SUMMARY KPI STRIP ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <ClayCard className="p-4 flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500">
            <span>API Calls</span>
            <Activity className="w-3.5 h-3.5 text-zinc-400" />
          </div>
          <div className="text-2xl font-semibold font-mono text-zinc-900">
            {s ? s.totalApiCalls.toLocaleString() : '—'}
          </div>
          <div className="text-[11px] text-zinc-500">
            {s ? `${s.totalTokensIn.toLocaleString()} in · ${s.totalTokensOut.toLocaleString()} out tokens` : 'loading…'}
          </div>
        </ClayCard>

        <ClayCard className="p-4 flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500">
            <span>Total API Cost</span>
            <DollarSign className="w-3.5 h-3.5 text-zinc-400" />
          </div>
          <div className="text-2xl font-semibold font-mono text-zinc-900">
            {s ? `$${s.totalApiCostUsd.toFixed(4)}` : '—'}
          </div>
          <div className="text-[11px] text-zinc-500">Real provider spend logged locally</div>
        </ClayCard>

        <ClayCard className="p-4 flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500">
            <span>Failure Rate</span>
            <AlertCircle className="w-3.5 h-3.5 text-zinc-400" />
          </div>
          <div className={`text-2xl font-semibold font-mono ${s && s.failedApiCalls > 0 ? 'text-rose-600' : 'text-zinc-900'}`}>
            {s ? `${s.apiFailRate}%` : '—'}
          </div>
          <div className="text-[11px] text-zinc-500">
            {s ? `${s.failedApiCalls} failed call(s)` : 'loading…'}
          </div>
        </ClayCard>

        <ClayCard className="p-4 flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500">
            <span>Avg Latency</span>
            <Clock className="w-3.5 h-3.5 text-zinc-400" />
          </div>
          <div className="text-2xl font-semibold font-mono text-zinc-900">
            {s ? `${s.avgLatencyMs}ms` : '—'}
          </div>
          <div className="text-[11px] text-zinc-500">
            {s ? `${s.monitoringRunsCount} monitoring · ${s.totalAudits} events` : 'loading…'}
          </div>
        </ClayCard>
      </div>

      {/* ── PER-ENGINE BREAKDOWN ── */}
      {(data?.byEngine || []).length > 0 && (
        <ClayCard className="p-4 overflow-x-auto">
          <h3 className="text-xs font-semibold text-zinc-900 mb-3">Cost &amp; Reliability by Engine</h3>
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-200 text-[11px] text-zinc-500 font-medium">
                <th className="py-2 pr-4">Engine</th>
                <th className="py-2 pr-4 text-right">Calls</th>
                <th className="py-2 pr-4 text-right">Failed</th>
                <th className="py-2 pr-4 text-right">Avg Latency</th>
                <th className="py-2 pr-4 text-right">Tokens (in/out)</th>
                <th className="py-2 text-right">Cost (USD)</th>
              </tr>
            </thead>
            <tbody className="font-mono">
              {data!.byEngine.map((row) => (
                <tr key={row.engine} className="border-b border-zinc-100 last:border-b-0">
                  <td className="py-2 pr-4 font-semibold text-zinc-900 font-sans">{row.engine}</td>
                  <td className="py-2 pr-4 text-right text-zinc-700">{row.calls}</td>
                  <td className={`py-2 pr-4 text-right ${row.failed > 0 ? 'text-rose-600 font-semibold' : 'text-zinc-500'}`}>
                    {row.failed} ({row.failRate}%)
                  </td>
                  <td className="py-2 pr-4 text-right text-zinc-700">{row.avgLatencyMs}ms</td>
                  <td className="py-2 pr-4 text-right text-zinc-600">
                    {row.tokensIn.toLocaleString()} / {row.tokensOut.toLocaleString()}
                  </td>
                  <td className="py-2 text-right text-zinc-900">${row.costUsd.toFixed(4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ClayCard>
      )}

      {/* ── LOG EXPLORER ── */}
      <ClayCard className="p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-lg border border-zinc-200">
            {([
              ['api', `API Calls (${data?.apiLogs.length ?? 0})`],
              ['monitoring', `Monitoring (${data?.monitoringLogs.length ?? 0})`],
              ['audit', `System Events (${data?.auditLogs.length ?? 0})`],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setLogTab(key)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  logTab === key ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {logTab === 'api' && (
              <>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-800"
                >
                  <option value="all">All statuses</option>
                  <option value="success">Success</option>
                  <option value="failed">Failed</option>
                </select>
                <select
                  value={engineFilter}
                  onChange={(e) => setEngineFilter(e.target.value)}
                  className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-800"
                >
                  <option value="all">All engines</option>
                  {engines.map((eng) => (
                    <option key={eng} value={eng}>{eng}</option>
                  ))}
                </select>
              </>
            )}
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter logs…"
                className="pl-8 pr-3 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs text-zinc-900 placeholder:text-zinc-400 w-44"
              />
            </div>
            <button
              type="button"
              onClick={load}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* API CALLS */}
        {logTab === 'api' && (
          <div className="overflow-x-auto">
            {(data?.apiLogs || []).length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500 flex flex-col items-center gap-2">
                <Terminal className="w-5 h-5 text-zinc-300" />
                <span>No API calls recorded yet. Add your API keys in Settings and run an audit.</span>
              </div>
            ) : (
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 text-[11px] text-zinc-500 font-medium">
                    <th className="py-2 pr-2 w-6"></th>
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Engine</th>
                    <th className="py-2 pr-3">Model</th>
                    <th className="py-2 pr-3">Domain</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3 text-right">Latency</th>
                    <th className="py-2 text-right">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {data!.apiLogs.map((log) => {
                    const isOpen = expandedId === log.id;
                    const failed = log.status === 'failed';
                    return (
                      <React.Fragment key={log.id}>
                        <tr
                          onClick={() => setExpandedId(isOpen ? null : log.id)}
                          className="border-b border-zinc-100 hover:bg-zinc-50 cursor-pointer"
                        >
                          <td className="py-2 pr-2 text-zinc-400">
                            {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                          </td>
                          <td className="py-2 pr-3 font-mono text-[11px] text-zinc-600 whitespace-nowrap">{fmtTime(log.timestamp)}</td>
                          <td className="py-2 pr-3 font-medium text-zinc-900">{log.engine}</td>
                          <td className="py-2 pr-3 font-mono text-[11px] text-zinc-600 truncate max-w-[180px]">{log.model || '—'}</td>
                          <td className="py-2 pr-3 text-zinc-700 truncate max-w-[160px]">{log.targetDomain || '—'}</td>
                          <td className="py-2 pr-3">
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                                failed
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {failed ? <AlertCircle className="w-2.5 h-2.5" /> : <CheckCircle2 className="w-2.5 h-2.5" />}
                              {log.status}
                            </span>
                          </td>
                          <td className="py-2 pr-3 text-right font-mono text-[11px] text-zinc-600">{log.latencyMs}ms</td>
                          <td className="py-2 text-right font-mono text-[11px] text-zinc-900">${log.costUsd.toFixed(4)}</td>
                        </tr>
                        {isOpen && (
                          <tr className="bg-zinc-50/80 border-b border-zinc-200">
                            <td colSpan={8} className="p-3 text-[11px] font-mono text-zinc-700 space-y-1.5">
                              {log.errorMessage && (
                                <div className="text-rose-700 bg-rose-50 border border-rose-200 rounded p-2 whitespace-pre-wrap break-words">
                                  <strong>Error:</strong> {log.errorMessage}
                                </div>
                              )}
                              <div><strong>Tokens:</strong> {log.tokensIn} in / {log.tokensOut} out {log.auditId ? `· Audit ID: ${log.auditId}` : ''}</div>
                              {log.promptText && (
                                <div className="whitespace-pre-wrap break-words max-h-40 overflow-y-auto bg-white border border-zinc-200 rounded p-2">
                                  {log.promptText}
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* MONITORING RUNS */}
        {logTab === 'monitoring' && (
          <div className="overflow-x-auto">
            {(data?.monitoringLogs || []).length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500">No monitoring runs yet.</div>
            ) : (
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 text-[11px] text-zinc-500 font-medium">
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Company</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3 text-right">Score</th>
                    <th className="py-2 text-right">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {data!.monitoringLogs.map((m) => (
                    <tr key={m.id} className="border-b border-zinc-100 last:border-b-0">
                      <td className="py-2 pr-3 font-mono text-[11px] text-zinc-600 whitespace-nowrap">{fmtTime(m.ts)}</td>
                      <td className="py-2 pr-3 text-zinc-900 font-medium">
                        {m.companyName} {m.companyDomain ? <span className="text-zinc-400 font-mono text-[11px]">({m.companyDomain})</span> : null}
                      </td>
                      <td className="py-2 pr-3 text-zinc-700">{m.status}</td>
                      <td className="py-2 pr-3 text-right font-mono text-zinc-900">{m.score !== null ? m.score : '—'}</td>
                      <td className="py-2 text-right font-mono text-zinc-900">${m.costUsd.toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* SYSTEM AUDIT EVENTS */}
        {logTab === 'audit' && (
          <div className="overflow-x-auto">
            {(data?.auditLogs || []).length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500">No system events recorded yet.</div>
            ) : (
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 text-[11px] text-zinc-500 font-medium">
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Actor</th>
                    <th className="py-2 pr-3">Action</th>
                    <th className="py-2">Target</th>
                  </tr>
                </thead>
                <tbody>
                  {data!.auditLogs.map((ev) => (
                    <tr key={ev.id} className="border-b border-zinc-100 last:border-b-0">
                      <td className="py-2 pr-3 font-mono text-[11px] text-zinc-600 whitespace-nowrap">{fmtTime(ev.ts)}</td>
                      <td className="py-2 pr-3 text-zinc-700">{ev.actor}</td>
                      <td className="py-2 pr-3 font-mono text-[11px] font-medium text-zinc-900">{ev.action}</td>
                      <td className="py-2 text-zinc-600 font-mono text-[11px] truncate max-w-[260px]">{ev.target || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </ClayCard>
    </div>
  );
}
