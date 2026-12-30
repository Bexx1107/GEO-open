import { Pool, QueryResultRow } from 'pg';
import { MIGRATIONS } from './migrations';

/**
 * One shared connection pool per process (kept on globalThis so Next.js dev hot-reload
 * doesn't leak connections). Migrations run automatically once per process, guarded by a
 * Postgres advisory lock so the public app and the admin app can start at the same time safely.
 */
const g = globalThis as unknown as { __geoPool?: Pool; __geoMigrated?: Promise<void> };

export function getPool(): Pool {
  if (!g.__geoPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL is not set. Example: postgresql://<user>:<password>@127.0.0.1:5432/geoo');
    }
    g.__geoPool = new Pool({
      connectionString,
      max: Number(process.env.DB_POOL_MAX || 10),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      statement_timeout: 15_000,
    });
    g.__geoPool.on('error', (err) => console.error('[db] idle client error', err.message));
  }
  return g.__geoPool;
}

export async function runMigrations(): Promise<void> {
  const client = await getPool().connect();
  try {
    await client.query('SELECT pg_advisory_lock(727001)');
    await client.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations (id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())'
    );
    const { rows } = await client.query<{ id: string }>('SELECT id FROM schema_migrations');
    const applied = new Set(rows.map((r) => r.id));
    for (const m of MIGRATIONS) {
      if (applied.has(m.id)) continue;
      try {
        await client.query('BEGIN');
        await client.query(m.sql);
        await client.query('INSERT INTO schema_migrations (id) VALUES ($1)', [m.id]);
        await client.query('COMMIT');
        console.log(`[db] applied migration ${m.id}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    }
  } finally {
    await client.query('SELECT pg_advisory_unlock(727001)').catch(() => undefined);
    client.release();
  }
}

function ensureMigrated(): Promise<void> {
  if (!g.__geoMigrated) {
    g.__geoMigrated = runMigrations().catch((err) => {
      g.__geoMigrated = undefined; // retry on next call
      throw err;
    });
  }
  return g.__geoMigrated;
}

export async function query<T extends QueryResultRow = any>(text: string, params: unknown[] = []): Promise<T[]> {
  await ensureMigrated();
  const res = await getPool().query<T>(text, params as any[]);
  return res.rows;
}

export async function queryOne<T extends QueryResultRow = any>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

export async function withTransaction<T>(fn: (q: <R extends QueryResultRow = any>(text: string, params?: unknown[]) => Promise<R[]>) => Promise<T>): Promise<T> {
  await ensureMigrated();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(async (text, params = []) => (await client.query(text, params as any[])).rows);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

export async function dbHealthy(): Promise<boolean> {
  try {
    await getPool().query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}
