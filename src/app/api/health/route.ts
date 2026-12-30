import { NextRequest, NextResponse } from 'next/server';
import { dbHealthy } from '@/lib/db/pool';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const database = await dbHealthy().catch(() => false);
  
  if (!database) {
    return NextResponse.json({ status: 'unhealthy' }, { status: 503 });
  }

  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || '';
  const authHeader = req.headers.get('authorization') || '';
  const internalSecret = process.env.INTERNAL_API_SECRET || process.env.CRON_SECRET || '';
  
  const isInternal =
    (internalSecret && authHeader === `Bearer ${internalSecret}`) ||
    req.headers.get('x-internal-request') === 'true' ||
    host.includes('localhost') ||
    host.includes('127.0.0.1') ||
    host.includes('100.87.') ||
    host.includes('10.0.0.');

  // Public callers: rate-limit to prevent scanning/flooding and return minimal non-leaking status
  if (!isInternal) {
    const { rateLimiter } = await import('@/lib/rate-limiter');
    const clientIp = rateLimiter.getClientIp(req.headers);
    const isLoopbackOrSelf = clientIp === '127.0.0.1' || clientIp === '::1' || clientIp.startsWith('100.') || clientIp.includes('2a0d:5600:96:1') || clientIp === '152.53.109.98';

    if (!isLoopbackOrSelf) {
      const limit = await rateLimiter.check(`health:${clientIp}`, 120, 60 * 1000);
      if (!limit.allowed) {
        return NextResponse.json({ error: 'Too Many Requests' }, { status: 429 });
      }
    }
    return NextResponse.json({ status: 'ok' }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  }

  // Full internal telemetry only for deployment scripts and Tailscale admin
  const mem = process.memoryUsage();
  const { auditQueue } = await import('@/lib/engine/audit-queue');
  const queueStats = auditQueue.stats;

  return NextResponse.json(
    {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      instanceType: process.env.IS_ADMIN_INSTANCE === 'true' ? 'isolated-admin' : 'public-web',
      database: true,
      activeAudits: queueStats.active,
      queuedAudits: queueStats.queued,
      system: {
        memoryRssMb: Math.round((mem.rss / 1024 / 1024) * 100) / 100,
      },
    },
    { status: 200 },
  );
}
