import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { DataStore } from './db/store';
import { query } from './db/pool';
import { UserMember } from './types';

/**
 * GEO-open single-user authentication helper.
 *
 * By default (no APP_PASSWORD set), the app runs strictly as a local
 * single-operator workspace bound to 127.0.0.1 and resolves directly to `usr_local`.
 *
 * If APP_PASSWORD is set in the environment (recommended when hosting behind a
 * reverse proxy), requests must provide matching HTTP Basic Auth credentials
 * (any username, password == APP_PASSWORD) verified in constant time.
 */

export const LOCAL_USER_ID = 'usr_local';

const g = globalThis as unknown as { __geoLocalUserPromise?: Promise<UserMember> };

/** Constant-time string comparison helper for secrets. */
export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

/** Always false in GEO-open: settings live directly inside the main dashboard app. */
export function isDedicatedAdminInstance(_req?: NextRequest): boolean {
  return false;
}

/** Ensure the single local workspace owner row exists in Postgres for foreign keys. */
export async function ensureLocalUser(): Promise<UserMember> {
  if (!g.__geoLocalUserPromise) {
    g.__geoLocalUserPromise = (async () => {
      const existing = await DataStore.getUserById(LOCAL_USER_ID);
      if (existing) return existing;

      await query(
        `INSERT INTO users (
          id, name, email, role, status, plan, max_sites,
          spend_limit_usd, current_spend_usd, bonus_balance_usd,
          subscription_status, has_completed_tour
        ) VALUES (
          $1, $2, $3, 'admin', 'active', 'agency', 1000,
          999999, 0, 0,
          'active', false
        )
        ON CONFLICT (id) DO NOTHING`,
        [LOCAL_USER_ID, 'Local Operator', 'operator@localhost']
      );

      const created = await DataStore.getUserById(LOCAL_USER_ID);
      if (!created) {
        throw new Error('Failed to initialize local operator account (usr_local)');
      }
      return created;
    })().catch((err) => {
      g.__geoLocalUserPromise = undefined;
      throw err;
    });
  }
  return g.__geoLocalUserPromise;
}

/**
 * Verify optional APP_PASSWORD via HTTP Basic Auth header.
 * Returns true if APP_PASSWORD is unset or the supplied password matches.
 */
export function isAuthorizedByAppPassword(req?: NextRequest): boolean {
  const expected = process.env.APP_PASSWORD;
  if (!expected) return true;
  if (!req) return false;

  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.startsWith('Basic ')) return false;
  try {
    const decoded = Buffer.from(authHeader.slice(6), 'base64').toString('utf8');
    const sep = decoded.indexOf(':');
    const password = sep >= 0 ? decoded.slice(sep + 1) : decoded;
    return safeEqual(password, expected);
  } catch {
    return false;
  }
}

/** Resolve the single local operator user for this request (or null if APP_PASSWORD rejects). */
export async function getSessionUser(req?: NextRequest): Promise<UserMember | null> {
  try {
    if (!isAuthorizedByAppPassword(req)) {
      return null;
    }
    return await ensureLocalUser();
  } catch (err) {
    console.error('[auth] getSessionUser failed:', (err as Error).message);
    return null;
  }
}

// Legacy no-op helpers kept only if any route still imports them during refactor.
export const ADMIN_SESSION_COOKIE_NAME = 'geo_admin_session';
export const CLIENT_SESSION_COOKIE_NAMES: string[] = [];
export async function endClientSession(_res: NextResponse, _req: NextRequest): Promise<void> {}
export async function startAdminSession(): Promise<void> {}
export async function endAdminSession(_res: NextResponse, _req: NextRequest): Promise<void> {}
