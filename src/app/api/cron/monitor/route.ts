import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { runDueMonitoring } from '@/lib/engine/monitoring';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false; // disabled unless configured
  const header = req.headers.get('authorization') || '';
  const given = header.startsWith('Bearer ') ? header.slice(7) : '';
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Triggered by system cron, e.g. every hour:
 *   curl -fsS -H "Authorization: Bearer $CRON_SECRET" http://127.0.0.1:3000/api/cron/monitor
 * Each call processes at most `max` due sites (default 10).
 */
export async function GET(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const max = Math.min(50, Math.max(1, Number(req.nextUrl.searchParams.get('max')) || 10));
  const results = await runDueMonitoring(max);
  return NextResponse.json({
    ran: results.length,
    totalCostUsd: Math.round(results.reduce((s, r) => s + r.costUsd, 0) * 10000) / 10000,
    results,
  });
}

export const POST = GET;
