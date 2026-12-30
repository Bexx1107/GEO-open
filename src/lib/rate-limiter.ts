// ─── SLIDING WINDOW RATE LIMITER (Postgres-backed) ───
// Shared by every process (public app, admin app, future workers) and survives restarts.
import { query, withTransaction } from './db/pool';

class RateLimiter {
  private lastCleanup = 0;

  private async maybeCleanup(): Promise<void> {
    const now = Date.now();
    if (now - this.lastCleanup < 5 * 60 * 1000) return;
    this.lastCleanup = now;
    // Nothing we track needs more than 24h of history for sliding windows, 7 days for blocks
    await query('DELETE FROM rate_events WHERE ts < $1', [now - 24 * 60 * 60 * 1000]).catch(() => undefined);
    await query('DELETE FROM rate_blocks WHERE ts < $1', [now - 7 * 24 * 60 * 60 * 1000]).catch(() => undefined);
  }

  /**
   * Record a hit and report whether it is within `limit` per `windowMs`.
   * The per-key advisory lock makes check+insert atomic under concurrency.
   */
  async check(
    key: string,
    limit: number,
    windowMs: number
  ): Promise<{ allowed: boolean; remaining: number; resetMs: number }> {
    const now = Date.now();
    const windowStart = now - windowMs;
    await this.maybeCleanup();
    return withTransaction(async (q) => {
      await q('SELECT pg_advisory_xact_lock(hashtext($1))', [key]);
      const rows = await q<{ n: string; oldest: string | null }>(
        'SELECT count(*)::text AS n, min(ts)::text AS oldest FROM rate_events WHERE key = $1 AND ts > $2',
        [key, windowStart]
      );
      const count = Number(rows[0]?.n || 0);
      if (count >= limit) {
        const oldest = rows[0]?.oldest ? Number(rows[0].oldest) : now;
        await q('INSERT INTO rate_blocks (key, ts, reason) VALUES ($1, $2, $3)', [
          key,
          now,
          'rate_limit_exceeded',
        ]).catch(() => undefined);
        return { allowed: false, remaining: 0, resetMs: Math.max(0, oldest + windowMs - now) };
      }
      await q('INSERT INTO rate_events (key, ts) VALUES ($1, $2)', [key, now]);
      return { allowed: true, remaining: limit - count - 1, resetMs: windowMs };
    });
  }

  /**
   * Client IP extraction. Handles Cloudflare, standard reverse proxies (Nginx/Caddy),
   * and forwarded chains to prevent collapsing all clients to 127.0.0.1.
   */
  getClientIp(headers: Headers): string {
    const cfIp = headers.get('cf-connecting-ip');
    if (cfIp) return cfIp.trim();

    const realIp = headers.get('x-real-ip');
    if (realIp) return realIp.trim();

    const forwardedFor = headers.get('x-forwarded-for');
    if (forwardedFor) {
      const parts = forwardedFor.split(',').map((p) => p.trim()).filter(Boolean);
      const ip = process.env.TRUSTED_PROXY === 'true' ? parts[parts.length - 1] : parts[0];
      if (ip) return ip;
    }

    return '127.0.0.1';
  }

  /** Is the key currently locked out after too many recorded failures? */
  async isBlocked(key: string, limit: number, windowMs: number): Promise<{ blocked: boolean; resetMs: number }> {
    const now = Date.now();
    const rows = await query<{ n: string; oldest: string | null }>(
      'SELECT count(*)::text AS n, min(ts)::text AS oldest FROM rate_events WHERE key = $1 AND ts > $2',
      [key, now - windowMs]
    );
    if (Number(rows[0]?.n || 0) >= limit) {
      const oldest = rows[0]?.oldest ? Number(rows[0].oldest) : now;
      await query('INSERT INTO rate_blocks (key, ts, reason) VALUES ($1, $2, $3)', [
        key,
        now,
        'lockout_threshold_exceeded',
      ]).catch(() => undefined);
      return { blocked: true, resetMs: Math.max(0, oldest + windowMs - now) };
    }
    return { blocked: false, resetMs: 0 };
  }

  async recordBlock(key: string, reason = 'manual_block'): Promise<void> {
    await query('INSERT INTO rate_blocks (key, ts, reason) VALUES ($1, $2, $3)', [key, Date.now(), reason]).catch(() => undefined);
  }

  async recordFailure(key: string): Promise<void> {
    await query('INSERT INTO rate_events (key, ts) VALUES ($1, $2)', [key, Date.now()]);
  }

  async refund(key: string): Promise<void> {
    await query(
      'DELETE FROM rate_events WHERE ctid IN (SELECT ctid FROM rate_events WHERE key = $1 ORDER BY ts DESC LIMIT 1)',
      [key]
    ).catch(() => undefined);
  }

  async reset(key: string): Promise<void> {
    await query('DELETE FROM rate_events WHERE key = $1', [key]);
  }
}

export const rateLimiter = new RateLimiter();
