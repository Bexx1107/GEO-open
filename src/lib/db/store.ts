import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { GEOScoreResult, CompanyProfile, RankDriftItem, UserMember, FreeScanLogItem, AccountPlan, B2BLead, B2BLeadStats, UserBranding } from '../types';
import { verifyPasswordAsync } from '../security/password';
import { encryptSecret, decryptSecret } from '../security/secret-box';
import { query, queryOne, withTransaction } from './pool';
import { getPlanLimits } from '../constants/plans';
import { escapeLikePattern } from '../security/sanitizer';
import { TRIAL_SPEND_LIMIT_USD, TOPUP_VALIDITY_MONTHS, chargeCredits, creditsToUsd } from '../constants/credits';
import { monitoringRunToAudit } from '../engine/monitoring-audit';

export interface AppSettings {
  openaiApiKey?: string;
  openaiModel?: string;
  anthropicApiKey?: string;
  anthropicModel?: string;
  geminiApiKey?: string;
  geminiModel?: string;
  perplexityApiKey?: string;
  perplexityModel?: string;
  serpApiKey?: string;
  /** Encrypted DataForSEO credential (Base64 token, "Basic <base64>", or "login:password"). */
  dataForSeoApiKey?: string;
  /** Master toggle for routing ChatGPT, Gemini, and Google AIO through DataForSEO. */
  useDataForSeo?: boolean;
  ollamaBaseUrl?: string;
  ollamaModel?: string;
  customSystemPrompt?: string;
  defaultLocale?: string;
  judgeEngine?: 'auto' | 'openai' | 'gemini' | 'claude' | 'ollama';
  judgeModel?: string;
  judgeSystemPrompt?: string;
  // Prompt Generator Settings
  promptGeneratorEngine?: 'gemini' | 'openai' | 'claude' | 'ollama' | 'auto';
  promptGeneratorModel?: string;
  // White-Label Agency Settings
  agencyName?: string;
  agencyLogoUrl?: string;
  agencyWebsite?: string;
  agencyTagline?: string;
  agencyEmail?: string;
  // Scraping & Proxy Infrastructure
  scrapingApiKey?: string;
  scrapingProvider?: 'builtin' | 'firecrawl';
}

/** Fields that hold third-party credentials: encrypted at rest (AES-256-GCM). */
const SECRET_SETTING_FIELDS = [
  'openaiApiKey',
  'anthropicApiKey',
  'geminiApiKey',
  'perplexityApiKey',
  'serpApiKey',
  'dataForSeoApiKey',
  'scrapingApiKey',
] as const;

const DEFAULT_COMPANIES: CompanyProfile[] = [
  {
    id: 'cmp_harvey_norman',
    name: 'Harvey Norman',
    domain: 'harveynorman.si',
    targetUrl: 'https://www.harveynorman.si',
    industry: 'Pohištvo, bela tehnika & elektronika',
    location: 'Ljubljana / Slovenija',
    locale: 'sl',
    competitors: ['Big Bang', 'Mimovrste', 'Lesnina XXXL', 'Shoppster'],
    notes: 'Ključni vzorčni profil za retail & pohištvo. Primer za primerjavo uvrstitev.',
    isDefault: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cmp_big_bang',
    name: 'Big Bang',
    domain: 'bigbang.si',
    targetUrl: 'https://www.bigbang.si',
    industry: 'Zabavna elektronika & gospodinjski aparati',
    location: 'Ljubljana / Slovenija',
    locale: 'sl',
    competitors: ['Harvey Norman', 'Mimovrste', 'Shoppster'],
    notes: 'Primerjalni profil za benchmark elektronike.',
    isDefault: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cmp_optiweb',
    name: 'Optiweb',
    domain: 'optiweb.com',
    targetUrl: 'https://www.optiweb.com',
    industry: 'Digitalna agencija, e-commerce & spletni razvoj',
    location: 'Škofja Loka / Ljubljana',
    locale: 'sl',
    competitors: ['Agencija Renderspace', 'Dhimahi', 'Innovatif'],
    notes: 'B2B digitalni profil za razvoj e-trgovin.',
    isDefault: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

export function generateHighEntropyInviteCode(): string {
  // Crockford / readable base-32 charset without ambiguous characters (no 0, O, 1, I)
  const charset = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = crypto.randomBytes(8);
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += charset[bytes[i] % charset.length];
  }
  return `GEO-${code.slice(0, 4)}-${code.slice(4, 8)}`;
}

export function atomicWriteFileSync(filePath: string, data: string): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  try {
    fs.writeFileSync(tmpPath, data, 'utf-8');
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore cleanup error
    }
    throw err;
  }
}

const iso = (v: any): string => (v instanceof Date ? v.toISOString() : String(v));
const round4 = (n: number) => Math.round(n * 10000) / 10000;

/** Row → UserMember. The password hash is NEVER included here. */
function mapUser(r: any): UserMember {
  return {
    id: r.id,
    name: r.name,
    email: r.email ?? undefined,
    inviteCode: r.invite_code ?? '',
    role: r.role,
    plan: r.plan as AccountPlan,
    maxSites: r.max_sites,
    spendLimitUsd: Number(r.spend_limit_usd),
    currentSpendUsd: Number(r.current_spend_usd),
    bonusBalanceUsd: Number(r.bonus_balance_usd ?? 0),
    subscriptionStatus: r.subscription_status ?? undefined,
    stripeCustomerId: r.stripe_customer_id ?? undefined,
    stripeSubscriptionId: r.stripe_subscription_id ?? undefined,
    currentPeriodEnd: r.current_period_end ? iso(r.current_period_end) : undefined,
    createdAt: iso(r.created_at),
    lastActiveAt: iso(r.last_active_at),
    status: r.status,
    hasCompletedTour: !!r.has_completed_tour,
  };
}

function mapAudit(r: any): GEOScoreResult {
  const audit = r.data as GEOScoreResult;
  return {
    ...audit,
    userId: r.user_id ?? undefined,
    isSample: r.is_sample || undefined,
    isArchived: r.is_archived || undefined,
    hiddenForUsers: r.hidden_for_users?.length ? r.hidden_for_users : undefined,
  } as GEOScoreResult;
}

function mapCompany(r: any): CompanyProfile {
  return {
    ...(r.data as CompanyProfile),
    id: r.id,
    userId: r.user_id ?? undefined,
    isDefault: r.is_default,
  };
}

let defaultsSeeded = false;
async function seedDefaultCompanies(): Promise<void> {
  if (defaultsSeeded) return;
  for (const c of DEFAULT_COMPANIES) {
    await query(
      `INSERT INTO companies (id, user_id, is_default, data) VALUES ($1, NULL, true, $2) ON CONFLICT (id) DO NOTHING`,
      [c.id, JSON.stringify(c)]
    );
  }
  defaultsSeeded = true;
}

async function isAdminUser(userId?: string): Promise<boolean> {
  if (!userId) return false;
  const row = await queryOne<{ role: string }>('SELECT role FROM users WHERE id = $1', [userId]);
  return row?.role === 'admin';
}

export class DataStore {
  // ─── USERS & QUOTAS ───

  static async getUsers(): Promise<UserMember[]> {
    const rows = await query('SELECT * FROM users ORDER BY created_at ASC');
    return rows.map(mapUser);
  }

  static async getUserById(id: string): Promise<UserMember | null> {
    if (!id) return null;
    const row = await queryOne('SELECT * FROM users WHERE id = $1', [id]);
    return row ? mapUser(row) : null;
  }

  static async getUserByEmail(email: string): Promise<UserMember | null> {
    const clean = (email || '').trim().toLowerCase();
    if (!clean) return null;
    const row = await queryOne('SELECT * FROM users WHERE lower(email) = $1', [clean]);
    return row ? mapUser(row) : null;
  }

  /** Invite-code lookup for MEMBERS only (admin accounts are never returned). */
  static async getUserByCode(code: string): Promise<UserMember | null> {
    const upper = (code || '').trim().toUpperCase();
    if (!upper) return null;
    const row = await queryOne(`SELECT * FROM users WHERE upper(invite_code) = $1 AND role = 'member'`, [upper]);
    return row ? mapUser(row) : null;
  }

  /**
   * Admin login: ONLY admin accounts, ONLY by password (scrypt, constant-time, non-blocking).
   * Always burns one hash verification so response time doesn't reveal whether an admin exists.
   */
  static async authenticateAdminAsync(password: string): Promise<UserMember | null> {
    if (!password || typeof password !== 'string') return null;
    const rows = await query(`SELECT * FROM users WHERE role = 'admin' AND status = 'active' AND password_hash IS NOT NULL`);
    for (const r of rows) {
      if (await verifyPasswordAsync(password, r.password_hash)) return mapUser(r);
    }
    return null;
  }

  static async setUserPasswordHash(userId: string, hash: string): Promise<void> {
    await query('UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1', [userId, hash]);
  }

  static async saveUser(user: UserMember): Promise<void> {
    await query(
      `UPDATE users SET name=$2, email=$3, role=$4, plan=$5, max_sites=$6, spend_limit_usd=$7,
              status=$8, has_completed_tour=$9, updated_at=now(), last_active_at=now()
       WHERE id=$1`,
      [
        user.id,
        user.name,
        user.email ? user.email.trim().toLowerCase() : null,
        user.role,
        user.plan || 'individual',
        user.maxSites ?? getPlanLimits(user.plan).maxSites,
        user.spendLimitUsd,
        user.status,
        !!user.hasCompletedTour,
      ]
    );
  }

  static async createUser(params: {
    name: string;
    email?: string;
    inviteCode?: string;
    role?: 'admin' | 'member';
    plan?: AccountPlan;
    maxSites?: number;
    spendLimitUsd?: number;
    passwordHash?: string;
  }): Promise<{ success: boolean; user?: UserMember; error?: string }> {
    try {
      const role = params.role || 'member';
      const plan: AccountPlan = params.plan || (role === 'admin' ? 'agency' : 'individual');
      const maxSites =
        typeof params.maxSites === 'number'
          ? params.maxSites
          : role === 'admin'
          ? 999
          : getPlanLimits(plan).maxSites;
      const email = params.email?.trim().toLowerCase() || null;
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { success: false, error: 'Neveljaven e-poštni naslov' };
      }
      if (email && (await this.getUserByEmail(email))) {
        return { success: false, error: 'Uporabnik s tem e-poštnim naslovom že obstaja' };
      }

      let inviteCode = params.inviteCode?.trim().toUpperCase() || '';
      if (inviteCode) {
        if (await queryOne('SELECT 1 FROM users WHERE upper(invite_code) = $1', [inviteCode])) {
          return { success: false, error: 'Povabilna koda že obstaja' };
        }
      } else {
        do {
          inviteCode = generateHighEntropyInviteCode();
        } while (await queryOne('SELECT 1 FROM users WHERE upper(invite_code) = $1', [inviteCode]));
      }

      const id = `usr_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
      const row = await queryOne(
        `INSERT INTO users (id, name, email, invite_code, password_hash, role, plan, max_sites, spend_limit_usd)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [
          id,
          params.name.trim() || 'Nov Član',
          email,
          inviteCode,
          params.passwordHash || null,
          role,
          plan,
          maxSites,
          typeof params.spendLimitUsd === 'number'
            ? Math.max(0, params.spendLimitUsd)
            : params.plan || role === 'admin'
            ? getPlanLimits(plan).spendLimitUsd
            : TRIAL_SPEND_LIMIT_USD,
        ]
      );
      return { success: true, user: mapUser(row) };
    } catch (err: any) {
      return { success: false, error: err.message || 'Napaka pri ustvarjanju uporabnika' };
    }
  }

  static async deleteUser(id: string): Promise<boolean> {
    const user = await this.getUserById(id);
    if (!user) return false;
    if (user.role === 'admin') {
      const admins = await queryOne<{ n: string }>(`SELECT count(*)::text AS n FROM users WHERE role='admin'`);
      if (Number(admins?.n || 0) <= 1) return false;
    }
    await query('DELETE FROM users WHERE id = $1', [id]); // cascades to sessions, audits, companies
    return true;
  }

  static async toggleUserStatus(id: string): Promise<{ success: boolean; status?: string }> {
    const row = await queryOne(
      `UPDATE users SET status = CASE WHEN status='active' THEN 'suspended' ELSE 'active' END, updated_at = now()
       WHERE id = $1 AND role <> 'admin' RETURNING status`,
      [id]
    );
    if (!row) return { success: false };
    if (row.status === 'suspended') {
      // Suspension takes effect immediately: kill every live session
      await query('DELETE FROM sessions WHERE user_id = $1', [id]);
    }
    return { success: true, status: row.status };
  }

  /**
   * Effective monthly/trial spend limit in USD.
   * Non-admin users without an active paid subscription lose their trial/plan pool
   * after 30 days from registration; only purchased/bonus credits remain spendable.
   */
  private static getEffectiveSpendLimitUsd(user: {
    role?: string;
    subscriptionStatus?: string;
    createdAt?: string;
    spendLimitUsd: number;
  }): number {
    if (user.role === 'admin') return user.spendLimitUsd;
    const isTrial = user.subscriptionStatus !== 'active';
    const createdAt = user.createdAt ? new Date(user.createdAt) : null;
    const isTrialExpired =
      isTrial &&
      createdAt &&
      !isNaN(createdAt.getTime()) &&
      Date.now() - createdAt.getTime() > 30 * 24 * 60 * 60 * 1000;
    return isTrialExpired ? 0 : user.spendLimitUsd;
  }

  static async canUserSpend(userId: string): Promise<{ allowed: boolean; spentUsd: number; limitUsd: number; remaining: number; bonusUsd: number }> {
    await this.ensureCreditPeriod(userId);
    const user = await this.getUserById(userId);
    if (!user) return { allowed: false, spentUsd: 0, limitUsd: 0, remaining: 0, bonusUsd: 0 };
    const bonusUsd = user.bonusBalanceUsd || 0;
    if (user.role === 'admin') {
      return { allowed: true, spentUsd: user.currentSpendUsd, limitUsd: user.spendLimitUsd, remaining: 999999, bonusUsd };
    }
    const effectiveLimit = this.getEffectiveSpendLimitUsd(user);
    const remaining = round4(Math.max(0, effectiveLimit - user.currentSpendUsd) + bonusUsd);
    return {
      allowed: user.status === 'active' && remaining > 0,
      spentUsd: user.currentSpendUsd,
      limitUsd: effectiveLimit,
      remaining,
      bonusUsd,
    };
  }

  /**
   * Atomic charge: monthly pool is consumed first, then purchased (bonus) credits.
   * Uses the exact same effective-limit rule as canUserSpend() so expired/canceled
   * trial pools never absorb charges meant for bonus_balance_usd.
   * Overflow beyond both still counts toward current_spend_usd (a run that started with a positive
   * balance is never cut mid-way), the next canUserSpend() will then block.
   */
  static async recordUserSpend(
    userId: string,
    costUsd: number,
    source: string = 'audit',
    meta: Record<string, unknown> = {}
  ): Promise<{ allowed: boolean; newSpend: number; remaining: number }> {
    await this.ensureCreditPeriod(userId);
    const cost = Math.max(0, Number(costUsd) || 0);
    const row = await queryOne(
      `WITH cur AS (
         SELECT id,
                current_spend_usd AS cs,
                CASE
                  WHEN role <> 'admin'
                   AND (subscription_status IS NULL OR subscription_status <> 'active')
                   AND created_at <= now() - interval '30 days'
                  THEN 0
                  ELSE spend_limit_usd
                END AS lim,
                bonus_balance_usd AS b
           FROM users WHERE id = $1 FOR UPDATE
       ), calc AS (
         SELECT id, cs, lim, b,
                LEAST(b, GREATEST($2::double precision - GREATEST(lim - cs, 0), 0)) AS btake
           FROM cur
       )
       UPDATE users u SET
         current_spend_usd = round((c.cs + $2::double precision - c.btake)::numeric, 4)::double precision,
         bonus_balance_usd = round((c.b - c.btake)::numeric, 4)::double precision,
         last_active_at = now()
       FROM calc c WHERE u.id = c.id
       RETURNING u.current_spend_usd, c.lim AS effective_limit_usd, u.bonus_balance_usd, u.role`,
      [userId, cost]
    );
    if (!row) return { allowed: false, newSpend: 0, remaining: 0 };
    const spent = Number(row.current_spend_usd);
    const limit = Number(row.effective_limit_usd);
    const bonus = Number(row.bonus_balance_usd);
    if (cost > 0) {
      await query(
        `INSERT INTO credit_ledger (user_id, kind, source, credits, cost_usd, meta) VALUES ($1,'usage',$2,$3,$4,$5)`,
        [userId, source, -chargeCredits(cost), cost, JSON.stringify(meta)]
      ).catch(() => {});
    }
    const remaining = round4(Math.max(0, limit - spent) + bonus);
    return {
      allowed: row.role === 'admin' || remaining > 0,
      newSpend: spent,
      remaining,
    };
  }

  /**
   * Atomic Credit Hold / Reservation:
   * Reserves holdCostUsd before starting an expensive long-running workflow (e.g. audit).
   * Prevents concurrent race conditions where 2 or more requests simultaneously pass canUserSpend
   * and subsequently overshoot the spend limit upon completion.
   */
  static async reserveUserSpend(
    userId: string,
    holdCostUsd: number
  ): Promise<{ allowed: boolean; remaining: number }> {
    await this.ensureCreditPeriod(userId);
    const hold = Math.max(0, Number(holdCostUsd) || 0);

    const user = await this.getUserById(userId);
    if (!user) return { allowed: false, remaining: 0 };
    if (user.role === 'admin') return { allowed: true, remaining: 999999 };
    if (user.status !== 'active') return { allowed: false, remaining: 0 };

    const bonusUsd = user.bonusBalanceUsd || 0;
    const effectiveLimit = this.getEffectiveSpendLimitUsd(user);
    const remaining = round4(Math.max(0, effectiveLimit - user.currentSpendUsd) + bonusUsd);
    if (remaining < hold || remaining <= 0) {
      return { allowed: false, remaining };
    }

    if (hold > 0) {
      // Record hold reservation atomically
      const updated = await this.recordUserSpend(userId, hold, 'audit_hold', { isHold: true });
      return { allowed: updated.allowed, remaining: updated.remaining };
    }

    return { allowed: true, remaining };
  }

  /**
   * Settles or refunds a previously placed credit hold.
   * If actualCostUsd < holdCostUsd, refunds the difference.
   * If actualCostUsd > holdCostUsd, charges the delta.
   */
  static async settleUserSpendHold(
    userId: string,
    holdCostUsd: number,
    actualCostUsd: number,
    source: string = 'audit',
    meta: Record<string, unknown> = {}
  ): Promise<{ allowed: boolean; newSpend: number; remaining: number }> {
    const hold = Math.max(0, Number(holdCostUsd) || 0);
    const actual = Math.max(0, Number(actualCostUsd) || 0);
    const delta = round4(actual - hold);

    if (delta > 0) {
      // Charge the remaining delta
      return await this.recordUserSpend(userId, delta, source, { ...meta, settledDelta: delta });
    } else if (delta < 0) {
      // Refund difference to whichever bucket funded the hold
      const refundAmount = Math.abs(delta);
      const row = await queryOne(
        `WITH cur AS (
           SELECT id,
                  current_spend_usd AS cs,
                  CASE
                    WHEN role <> 'admin'
                     AND (subscription_status IS NULL OR subscription_status <> 'active')
                     AND created_at <= now() - interval '30 days'
                    THEN 0
                    ELSE spend_limit_usd
                  END AS lim,
                  bonus_balance_usd AS b
             FROM users WHERE id = $1 FOR UPDATE
         )
         UPDATE users u SET
           bonus_balance_usd = CASE
             WHEN c.cs >= c.lim THEN round((c.b + $2::double precision)::numeric, 4)::double precision
             ELSE c.b
           END,
           current_spend_usd = CASE
             WHEN c.cs >= c.lim THEN c.cs
             ELSE GREATEST(0, round((c.cs - $2::double precision)::numeric, 4)::double precision)
           END
         FROM cur c WHERE u.id = c.id
         RETURNING u.current_spend_usd, c.lim AS effective_limit_usd, u.bonus_balance_usd, u.role`,
        [userId, refundAmount]
      );
      if (!row) return { allowed: false, newSpend: 0, remaining: 0 };
      const spent = Number(row.current_spend_usd);
      const limit = Number(row.effective_limit_usd);
      const bonus = Number(row.bonus_balance_usd);
      const remaining = round4(Math.max(0, limit - spent) + bonus);
      return { allowed: true, newSpend: spent, remaining };
    }

    const current = await this.canUserSpend(userId);
    return { allowed: current.allowed, newSpend: current.spentUsd, remaining: current.remaining };
  }

  static async updateUserTour(userId: string, completed: boolean): Promise<void> {
    await query('UPDATE users SET has_completed_tour = $2 WHERE id = $1', [userId, completed]);
  }

  static async updateUserLimit(userId: string, newLimitUsd: number): Promise<void> {
    await query('UPDATE users SET spend_limit_usd = $2 WHERE id = $1', [userId, Math.max(0, newLimitUsd)]);
  }

  static async updateUserPlan(userId: string, plan: AccountPlan, maxSites?: number, spendLimitUsd?: number): Promise<void> {
    const sites = typeof maxSites === 'number' ? maxSites : getPlanLimits(plan).maxSites;
    const defaultLimit = getPlanLimits(plan).spendLimitUsd;
    const limit = typeof spendLimitUsd === 'number' ? spendLimitUsd : defaultLimit;
    await query('UPDATE users SET plan = $2, max_sites = $3, spend_limit_usd = $4, updated_at = now() WHERE id = $1', [userId, plan, sites, limit]);
  }

  static async resetUserSpend(userId: string): Promise<void> {
    await query('UPDATE users SET current_spend_usd = 0, credits_period_start = now() WHERE id = $1', [userId]);
  }

  /**
   * Lazy credit-period maintenance: expire bonus credits, reset the monthly pool
   * for paying users, and expire trial credits after 1 month for trialing users.
   */
  static async ensureCreditPeriod(userId: string): Promise<void> {
    await query(
      `UPDATE users SET bonus_balance_usd = 0, bonus_expires_at = NULL
       WHERE id = $1 AND bonus_balance_usd > 0 AND bonus_expires_at IS NOT NULL AND bonus_expires_at <= now()`,
      [userId]
    );

    // Active subscribers get monthly credit reset
    await query(
      `UPDATE users SET
         current_spend_usd = 0,
         credits_period_start = credits_period_start
           + ((extract(year from age(now(), credits_period_start)) * 12
               + extract(month from age(now(), credits_period_start)))::int || ' months')::interval
       WHERE id = $1 AND role <> 'admin' AND subscription_status = 'active'
         AND credits_period_start + interval '1 month' <= now()`,
      [userId]
    );

    // Non-active accounts (trialing/canceled): pool credits expire 30 days after registration
    await query(
      `UPDATE users SET spend_limit_usd = 0
       WHERE id = $1 AND role <> 'admin' AND (subscription_status IS NULL OR subscription_status <> 'active')
         AND created_at <= now() - interval '30 days' AND spend_limit_usd > 0`,
      [userId]
    );
  }

  static async addBonusCredits(
    userId: string,
    credits: number,
    kind: 'topup' | 'bonus',
    meta: Record<string, unknown> = {}
  ): Promise<{ success: boolean; bonusBalanceUsd?: number }> {
    const whole = Math.max(0, Math.floor(credits));
    const usd = creditsToUsd(whole);
    if (usd <= 0) return { success: false };
    const row = await queryOne(
      `UPDATE users SET bonus_balance_usd = round((bonus_balance_usd + $2)::numeric, 4)::double precision,
                        bonus_expires_at = now() + ($3 || ' months')::interval
       WHERE id = $1 RETURNING bonus_balance_usd`,
      [userId, usd, String(TOPUP_VALIDITY_MONTHS)]
    );
    if (!row) return { success: false };
    await query(
      `INSERT INTO credit_ledger (user_id, kind, credits, cost_usd, meta) VALUES ($1,$2,$3,$4,$5)`,
      [userId, kind, whole, usd, JSON.stringify(meta)]
    );
    return { success: true, bonusBalanceUsd: Number(row.bonus_balance_usd) };
  }

  static async getCreditLedger(userId: string, limit = 50): Promise<any[]> {
    return (await query(`SELECT * FROM credit_ledger WHERE user_id = $1 ORDER BY ts DESC LIMIT $2`, [userId, limit])) as any[];
  }

  static async setUserEmail(userId: string, email: string): Promise<{ success: boolean; error?: string; user?: UserMember }> {
    const trimmed = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return { success: false, error: 'Neveljaven e-poštni naslov' };
    }
    const existing = await this.getUserByEmail(trimmed);
    if (existing && existing.id !== userId) {
      return { success: false, error: 'Uporabnik s tem e-poštnim naslovom že obstaja' };
    }
    const row = await queryOne(
      `UPDATE users SET email = $1, updated_at = now() WHERE id = $2 RETURNING *`,
      [trimmed, userId]
    );
    if (!row) return { success: false, error: 'Uporabnik ni bil najden' };
    return { success: true, user: mapUser(row) };
  }

  // ─── ADMIN SESSIONS (separate from client sessions; revocable; only a hash is stored) ───

  static async createAdminSession(userId: string, ip?: string, userAgent?: string, rememberMe = false): Promise<{ token: string; maxAgeSec: number }> {
    const token = crypto.randomBytes(32).toString('base64url');
    const maxAgeSec = rememberMe ? 7 * 24 * 60 * 60 : 8 * 60 * 60; // 7 days if remembered, 8 hours default
    await query(
      `INSERT INTO admin_sessions (id, user_id, token_hash, expires_at, ip_address, user_agent)
       VALUES ($1,$2,$3, now() + ($4 || ' seconds')::interval, $5, $6)`,
      [crypto.randomUUID(), userId, crypto.createHash('sha256').update(token).digest('hex'), String(maxAgeSec), ip || null, (userAgent || '').slice(0, 300)]
    );
    await query('DELETE FROM admin_sessions WHERE expires_at < now()');
    return { token, maxAgeSec };
  }

  static async getAdminSessionUser(token: string): Promise<UserMember | null> {
    if (!token) return null;
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    const row = await queryOne(
      `SELECT u.* FROM admin_sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1 AND s.expires_at > now() AND u.role = 'admin' AND u.status = 'active'`,
      [hash]
    );
    return row ? mapUser(row) : null;
  }

  static async revokeAdminSession(token: string): Promise<void> {
    if (!token) return;
    await query('DELETE FROM admin_sessions WHERE token_hash = $1', [crypto.createHash('sha256').update(token).digest('hex')]);
  }

  static async revokeAllAdminSessions(userId: string): Promise<void> {
    await query('DELETE FROM admin_sessions WHERE user_id = $1', [userId]);
  }

  // ─── CLIENT SESSIONS (direct database fallback & explicit revocation) ───

  static async getClientSessionUser(token: string): Promise<UserMember | null> {
    if (!token || typeof token !== 'string') return null;
    const rawToken = token.trim().split('.')[0];
    if (!rawToken) return null;
    const row = await queryOne(
      `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token = $1 AND s.expires_at > now() AND u.status = 'active'`,
      [rawToken]
    );
    return row ? mapUser(row) : null;
  }

  static async revokeClientSession(token: string): Promise<void> {
    if (!token || typeof token !== 'string') return;
    const rawToken = token.trim().split('.')[0];
    if (!rawToken) return;
    await query('DELETE FROM sessions WHERE token = $1', [rawToken]);
  }

  static async revokeAllClientSessions(userId: string): Promise<void> {
    if (!userId) return;
    await query('DELETE FROM sessions WHERE user_id = $1', [userId]);
  }

  // ─── AUDITS (tenant-scoped) ───

  static async saveAudit(audit: GEOScoreResult, userId?: string): Promise<void> {
    if (userId) audit.userId = userId;
    const owner = audit.userId || null;

    // Auto-link or auto-create company workspace if missing so audits are never orphaned
    if (owner && !audit.companyId && audit.targetUrl) {
      try {
        const companies = await this.getCompanies(owner, { ownOnly: true });
        const domain = audit.targetUrl.replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase();
        let match = companies.find((c) =>
          (c.domain && (domain.includes(c.domain.toLowerCase()) || c.domain.toLowerCase().includes(domain))) ||
          (c.name && audit.brandName && c.name.toLowerCase() === audit.brandName.toLowerCase())
        );
        if (!match && !audit.isSample) {
          const newComp: CompanyProfile = {
            id: `comp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            name: audit.brandName || domain,
            domain: domain,
            targetUrl: audit.targetUrl || (domain ? `https://${domain}` : ''),
            industry: 'Splošno',
            location: 'Slovenija',
            locale: (audit.locale as any) || 'sl',
            competitors: (
              (Array.isArray((audit as any).config?.competitors) && (audit as any).config.competitors.length > 0
                ? (audit as any).config.competitors
                : Array.isArray(audit.crawlResult?.suggestedCompetitors) && audit.crawlResult.suggestedCompetitors.length > 0
                ? audit.crawlResult.suggestedCompetitors
                : Array.isArray((audit as any).competitors)
                ? (audit as any).competitors
                : [])
            )
              .map((c: any) => (typeof c === 'string' ? c : c?.name))
              .filter((c: any): c is string => typeof c === 'string' && c.trim().length > 0 && c.trim().length <= 60)
              .slice(0, 8),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          await this.saveCompany(newComp, owner);
          match = newComp;
        }
        if (match) {
          audit.companyId = match.id;
        }
      } catch (err) {
        console.error('Failed auto-linking company in saveAudit:', err);
      }
    }

    await query(
      `INSERT INTO audits (id, user_id, is_sample, is_archived, hidden_for_users, ts, data)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, is_archived = EXCLUDED.is_archived,
                                      hidden_for_users = EXCLUDED.hidden_for_users, is_sample = EXCLUDED.is_sample
       WHERE audits.user_id IS NULL OR audits.user_id = EXCLUDED.user_id`,
      [
        audit.id,
        owner,
        !!audit.isSample,
        !!audit.isArchived,
        audit.hiddenForUsers || [],
        audit.timestamp || new Date().toISOString(),
        JSON.stringify(audit),
      ]
    );

    if (audit.spendTracking) {
      await this.recordSpend({
        id: `sp_${audit.id}`,
        auditId: audit.id,
        userId: owner || undefined,
        timestamp: audit.timestamp || new Date().toISOString(),
        brandName: audit.brandName,
        targetUrl: audit.targetUrl,
        isSimulation: audit.spendTracking.isSimulation,
        totalCostUsd: audit.spendTracking.totalCostUsd,
        totalTokensIn: audit.spendTracking.totalTokensIn,
        totalTokensOut: audit.spendTracking.totalTokensOut,
        breakdown: audit.spendTracking.breakdown,
      } as import('../types').SpendRecord);
    }
  }

  static async getMonitoringAudits(userId?: string, limit = 500, options?: { allowAllTenants?: boolean; ownOnly?: boolean }): Promise<GEOScoreResult[]> {
    if (!process.env.DATABASE_URL) return [];
    let rows: any[] = [];
    // null = cross-tenant view (admin or allowAllTenants). A tenant id = restrict the
    // baseline pre-fetch to that tenant's own audits.
    let baselineScopeUserId: string | null = null;
    if (!userId) {
      if (options?.allowAllTenants) {
        rows = await query(
          `SELECT m.id, m.user_id, m.company_id, m.ts, m.score, m.cost_usd, m.data,
                  c.id as c_id, c.user_id as c_user_id, c.is_default as c_is_default, c.data as company_data
             FROM monitoring_runs m
             LEFT JOIN companies c ON c.id = m.company_id
            WHERE m.data->>'status' = 'done'
            ORDER BY m.ts DESC LIMIT $1`,
          [limit]
        );
      } else {
        return [];
      }
    } else if (!options?.ownOnly && await isAdminUser(userId)) {
      rows = await query(
        `SELECT m.id, m.user_id, m.company_id, m.ts, m.score, m.cost_usd, m.data,
                c.id as c_id, c.user_id as c_user_id, c.is_default as c_is_default, c.data as company_data
           FROM monitoring_runs m
           LEFT JOIN companies c ON c.id = m.company_id
          WHERE m.data->>'status' = 'done'
          ORDER BY m.ts DESC LIMIT $1`,
        [limit]
      );
    } else {
      rows = await query(
        `SELECT m.id, m.user_id, m.company_id, m.ts, m.score, m.cost_usd, m.data,
                c.id as c_id, c.user_id as c_user_id, c.is_default as c_is_default, c.data as company_data
           FROM monitoring_runs m
           LEFT JOIN companies c ON c.id = m.company_id
          WHERE m.data->>'status' = 'done' AND m.user_id = $1
          ORDER BY m.ts DESC LIMIT $2`,
        [userId, limit]
      );
      // Single-tenant path: baselines must be scoped to this tenant below.
      baselineScopeUserId = userId!;
    }

    // Pre-fetch latest full audit per company to inherit technical score across monitoring runs.
    // A tenant only ever inherits from its OWN audits: an unscoped pre-fetch let a tenant point a
    // company at a competitor's domain (or reuse their brand name) and inherit their technicalAudit.
    const baselineRows = baselineScopeUserId
      ? await query(
          `SELECT data FROM audits
            WHERE NOT is_archived AND user_id = $1
            ORDER BY ts DESC LIMIT 500`,
          [baselineScopeUserId]
        ).catch(() => [])
      : await query(
          `SELECT data FROM audits WHERE NOT is_archived ORDER BY ts DESC LIMIT 500`
        ).catch(() => []);
    const baselineMap = new Map<string, any>();
    for (const br of baselineRows) {
      if (br?.data?.targetUrl) {
        const u = String(br.data.targetUrl).toLowerCase().replace(/\/+$/, '');
        if (!baselineMap.has(u)) baselineMap.set(u, br.data);
      }
      if (br?.data?.brandName) {
        const b = String(br.data.brandName).toLowerCase().trim();
        if (!baselineMap.has(b)) baselineMap.set(b, br.data);
      }
    }

    return rows.map((r: any) => {
      const company = r.company_data
        ? { ...(r.company_data as CompanyProfile), id: r.c_id, userId: r.c_user_id, isDefault: r.c_is_default }
        : null;
      const baseAudit = company?.targetUrl
        ? baselineMap.get(String(company.targetUrl).toLowerCase().replace(/\/+$/, ''))
        : (company?.name ? baselineMap.get(String(company.name).toLowerCase().trim()) : null);
      return monitoringRunToAudit(
        {
          id: r.id,
          user_id: r.user_id,
          company_id: r.company_id,
          ts: r.ts,
          score: r.score !== null && r.score !== undefined ? Number(r.score) : null,
          cost_usd: Number(r.cost_usd || 0),
          data: r.data,
        },
        company,
        baseAudit
      );
    });
  }

  static async getAudits(userId?: string, limit = 500, options?: { allowAllTenants?: boolean; ownOnly?: boolean }): Promise<GEOScoreResult[]> {
    if (!process.env.DATABASE_URL) return [];
    let audits: GEOScoreResult[] = [];
    if (!userId) {
      if (options?.allowAllTenants) {
        const rows = await query('SELECT * FROM audits WHERE NOT is_archived ORDER BY ts DESC LIMIT $1', [limit]);
        audits = rows.map(mapAudit);
      }
    } else if (!options?.ownOnly && await isAdminUser(userId)) {
      const rows = await query(
        'SELECT * FROM audits WHERE NOT is_archived AND NOT ($1 = ANY(hidden_for_users)) ORDER BY ts DESC LIMIT $2',
        [userId, limit]
      );
      audits = rows.map(mapAudit);
    } else {
      // Members: ONLY their own audits. Never expose other tenants or unowned audits.
      const rows = await query(
        `SELECT * FROM audits
         WHERE NOT is_archived AND NOT ($1 = ANY(hidden_for_users)) AND user_id = $1
         ORDER BY ts DESC LIMIT $2`,
        [userId, limit]
      );
      audits = rows.map(mapAudit);
    }

    const monitoringAudits = await this.getMonitoringAudits(userId, limit, options).catch((err) => {
      console.warn('[getAudits] Error fetching monitoring audits:', err);
      return [];
    });
    if (monitoringAudits.length === 0) return audits;

    const merged = [...audits, ...monitoringAudits];
    const seen = new Set<string>();
    const deduplicated = merged.filter((a) => {
      if (seen.has(a.id)) return false;
      seen.add(a.id);
      return true;
    });
    deduplicated.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return deduplicated.slice(0, limit);
  }

  /** When `userId` is given, a non-admin can only read their own audits. Anonymous callers cannot read private audits. */
  static async getAuditById(id: string, userId?: string): Promise<GEOScoreResult | null> {
    if (id.startsWith('mon_')) {
      const row = await queryOne(
        `SELECT m.id, m.user_id, m.company_id, m.ts, m.score, m.cost_usd, m.data,
                c.id as c_id, c.user_id as c_user_id, c.is_default as c_is_default, c.data as company_data
           FROM monitoring_runs m
           LEFT JOIN companies c ON c.id = m.company_id
          WHERE m.id = $1`,
        [id]
      );
      if (!row) {
        // Fall back to checking audits table if monitoring run was persisted there
        const auditRow = await queryOne('SELECT * FROM audits WHERE id = $1', [id]);
        if (auditRow) {
          if (!userId) return null;
          if (auditRow.user_id !== userId && !(await isAdminUser(userId))) return null;
          return mapAudit(auditRow);
        }
        return null;
      }
      if (!userId) {
        return null;
      }
      if (row.user_id !== userId && !(await isAdminUser(userId))) return null;
      const company = row.company_data
        ? { ...(row.company_data as CompanyProfile), id: row.c_id, userId: row.c_user_id, isDefault: row.c_is_default }
        : null;

      let baselineAudit: any = null;
      if (company?.targetUrl || company?.name) {
        // Tenant-scoped and wildcard-escaped. This row's technicalAudit/technicalGeoScore get
        // copied into the result below, so an unscoped lookup hands one tenant another tenant's
        // site data. Scope to the RUN OWNER (row.user_id), not the viewer: an admin inspecting a
        // tenant's run must still see that tenant's own baseline.
        const baseRow = await queryOne(
          `SELECT data FROM audits
            WHERE NOT is_archived
              AND user_id = $3
              AND (data->>'brandName' ILIKE $1 ESCAPE '\\'
                   OR data->>'targetUrl' ILIKE $2 ESCAPE '\\')
            ORDER BY ts DESC LIMIT 1`,
          [escapeLikePattern(company.name || ''), escapeLikePattern(company.targetUrl || ''), row.user_id]
        );
        if (baseRow?.data) {
          baselineAudit = baseRow.data;
        }
      }

      return monitoringRunToAudit(
        {
          id: row.id,
          user_id: row.user_id,
          company_id: row.company_id,
          ts: row.ts,
          score: row.score !== null && row.score !== undefined ? Number(row.score) : null,
          cost_usd: Number(row.cost_usd || 0),
          data: row.data,
        },
        company,
        baselineAudit
      );
    }

    const row = await queryOne('SELECT * FROM audits WHERE id = $1', [id]);
    if (!row) return null;
    if (!userId) {
      return row.is_sample ? mapAudit(row) : null;
    }
    if (row.user_id !== userId && !(await isAdminUser(userId))) return null;
    return mapAudit(row);
  }

  static async getAudit(id: string, userId?: string): Promise<GEOScoreResult | null> {
    return this.getAuditById(id, userId);
  }

  /** Soft delete: spend and audit trails are preserved. Members can only archive their own audits. Fails closed if no userId. */
  static async deleteAudit(id: string, userId?: string): Promise<boolean> {
    if (!userId) return false;
    if (id.startsWith('mon_')) {
      const monRow = await queryOne('SELECT user_id, company_id FROM monitoring_runs WHERE id = $1', [id]);
      const auditRow = await queryOne('SELECT user_id, is_sample, data FROM audits WHERE id = $1', [id]);

      const ownerId = monRow?.user_id || auditRow?.user_id;
      if (!ownerId && !monRow && !auditRow) return false;

      const authorized = (await isAdminUser(userId)) || ownerId === userId;
      if (!authorized) return false;

      if (monRow) {
        await query('DELETE FROM monitoring_runs WHERE id = $1', [id]);
      }
      if (auditRow) {
        await query('UPDATE audits SET is_archived = true, data = jsonb_set(data, \'{archivedAt}\', to_jsonb($2::text)) WHERE id = $1', [
          id,
          new Date().toISOString(),
        ]);
      }

      const companyId = monRow?.company_id || auditRow?.data?.companyId;
      if (companyId) {
        const remainingMon = await queryOne<{ score: number | null; ts: string }>(
          `SELECT score, ts FROM monitoring_runs WHERE company_id = $1 ORDER BY ts DESC LIMIT 1`,
          [companyId]
        );
        const comp = await this.getCompanyById(companyId, userId);
        if (comp) {
          comp.lastMonitoringScore = remainingMon ? (remainingMon.score ?? undefined) : undefined;
          comp.lastMonitoringAt = remainingMon ? remainingMon.ts : undefined;
          await this.saveCompany(comp, userId).catch(() => {});
        }
      }
      return true;
    }
    const row = await queryOne('SELECT user_id, is_sample FROM audits WHERE id = $1', [id]);
    if (!row) return false;
    if ((await isAdminUser(userId)) || row.user_id === userId) {
      await query('UPDATE audits SET is_archived = true, data = jsonb_set(data, \'{archivedAt}\', to_jsonb($2::text)) WHERE id = $1', [
        id,
        new Date().toISOString(),
      ]);
      return true;
    }
    if (row.is_sample) {
      await query('UPDATE audits SET hidden_for_users = array_append(hidden_for_users, $2) WHERE id = $1 AND NOT ($2 = ANY(hidden_for_users))', [id, userId]);
      return true;
    }
    return false; // someone else's private audit: refuse
  }

  // ─── SPENDING ───

  static async recordSpend(record: import('../types').SpendRecord & { userId?: string }): Promise<void> {
    try {
      await query(
        `INSERT INTO spend_records (id, user_id, audit_id, ts, data) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, ts = EXCLUDED.ts`,
        [record.id, record.userId || null, (record as any).auditId || null, record.timestamp || new Date().toISOString(), JSON.stringify(record)]
      );
    } catch (err) {
      // Callers often fire-and-forget this; it must never reject.
      console.error('[spend] failed to record', record.id, (err as Error).message);
    }
  }

  static async getSpendingRecords(userId?: string, limit = 500): Promise<import('../types').SpendRecord[]> {
    if (userId && !(await isAdminUser(userId))) {
      const rows = await query('SELECT data FROM spend_records WHERE user_id = $1 ORDER BY ts DESC LIMIT $2', [userId, limit]);
      return rows.map((r) => r.data);
    }
    const rows = await query('SELECT data FROM spend_records ORDER BY ts DESC LIMIT $1', [limit]);
    return rows.map((r) => r.data);
  }

  static async getSpendingAnalytics(userId?: string): Promise<import('../types').OverallSpendingAnalytics> {
    const records = await this.getSpendingRecords(userId);
    const now = new Date();
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    let allTimeCostUsd = 0;
    let thisMonthCostUsd = 0;
    let liveAuditsCount = 0;
    let totalTokensIn = 0;
    let totalTokensOut = 0;
    const byEngine: Record<string, number> = {
      chatgpt: 0,
      claude: 0,
      gemini: 0,
      perplexity: 0,
      copilot: 0,
      google_aio: 0,
      google_aimode: 0,
      ollama: 0,
      ai_judge: 0,
      firecrawl: 0,
      prompt_generator: 0,
      competitor_suggest: 0,
      content_optimizer: 0,
    };
    const byBrand: Record<string, { totalCostUsd: number; totalTokens: number; auditsCount: number }> = {};

    for (const r of records) {
      allTimeCostUsd += r.totalCostUsd || 0;
      totalTokensIn += r.totalTokensIn || 0;
      totalTokensOut += r.totalTokensOut || 0;
      if (!r.isSimulation) liveAuditsCount++;
      if (r.timestamp && String(r.timestamp).startsWith(currentMonthKey)) thisMonthCostUsd += r.totalCostUsd || 0;
      if (Array.isArray(r.breakdown)) {
        for (const item of r.breakdown) {
          if (item.engine && typeof item.costUsd === 'number') {
            byEngine[item.engine] = (byEngine[item.engine] || 0) + item.costUsd;
          }
        }
      }
      const bName = r.brandName || 'Neznano podjetje';
      if (!byBrand[bName]) byBrand[bName] = { totalCostUsd: 0, totalTokens: 0, auditsCount: 0 };
      byBrand[bName].totalCostUsd += r.totalCostUsd || 0;
      byBrand[bName].totalTokens += (r.totalTokensIn || 0) + (r.totalTokensOut || 0);
      byBrand[bName].auditsCount += 1;
    }

    return {
      allTimeCostUsd,
      thisMonthCostUsd,
      totalAuditsCount: records.length,
      liveAuditsCount,
      totalTokensIn,
      totalTokensOut,
      byEngine,
      byBrand,
      recentLogs: records.slice(0, 25),
    };
  }

  static async resetSpending(): Promise<void> {
    await query('DELETE FROM spend_records');
  }

  // ─── API CALL LOGS (telemetry for AI queries, errors, and latencies) ───

  static async recordApiCall(entry: {
    engine: string;
    model?: string;
    status: 'success' | 'failed';
    errorMessage?: string;
    promptText?: string;
    targetDomain?: string;
    costUsd?: number;
    tokensIn?: number;
    tokensOut?: number;
    latencyMs?: number;
    auditId?: string;
    userId?: string;
  }): Promise<void> {
    try {
      const id = `call_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      await query(
        `INSERT INTO api_call_logs (id, ts, engine, model, status, error_message, prompt_text, target_domain, cost_usd, tokens_in, tokens_out, latency_ms, audit_id, user_id)
         VALUES ($1, now(), $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [
          id,
          entry.engine,
          entry.model || null,
          entry.status,
          entry.errorMessage || null,
          entry.promptText ? entry.promptText.substring(0, 500) : null,
          entry.targetDomain || null,
          entry.costUsd || 0,
          entry.tokensIn || 0,
          entry.tokensOut || 0,
          entry.latencyMs || 0,
          entry.auditId || null,
          entry.userId || null,
        ]
      );
    } catch (err: any) {
      console.error('[api_call_logs] failed to record call log:', err?.message || err);
    }
  }

  static async getApiCallLogs(options: { status?: 'success' | 'failed'; limit?: number } = {}): Promise<import('../types').ApiCallLog[]> {
    const limit = options.limit || 50;
    let sql = 'SELECT id, ts, engine, model, status, error_message, prompt_text, target_domain, cost_usd, tokens_in, tokens_out, latency_ms, audit_id, user_id FROM api_call_logs';
    const params: any[] = [];
    if (options.status) {
      sql += ' WHERE status = $1';
      params.push(options.status);
    }
    sql += ` ORDER BY ts DESC LIMIT $${params.length + 1}`;
    params.push(limit);

    const rows = await query(sql, params);
    return rows.map((r) => ({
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
      userId: r.user_id || undefined,
    }));
  }

  static async getApiCallStats(): Promise<import('../types').ApiCallStats> {
    const totalRow = await queryOne<{ total: string; failed: string }>(
      `SELECT count(*)::text AS total, count(*) FILTER (WHERE status = 'failed')::text AS failed FROM api_call_logs`
    );
    const total = Number(totalRow?.total || 0);
    const failed = Number(totalRow?.failed || 0);
    const success = Math.max(0, total - failed);
    const failRate = total > 0 ? Math.round((failed / total) * 1000) / 10 : 0;

    const engineRows = await query<{ engine: string; total: string; failed: string }>(
      `SELECT engine, count(*)::text AS total, count(*) FILTER (WHERE status = 'failed')::text AS failed FROM api_call_logs GROUP BY engine`
    );
    const byEngine: Record<string, { total: number; failed: number }> = {};
    for (const er of engineRows) {
      byEngine[er.engine] = {
        total: Number(er.total || 0),
        failed: Number(er.failed || 0),
      };
    }

    return { total, success, failed, failRate, byEngine };
  }

  static async getSecurityMetrics(): Promise<import('../types').SecurityMetrics> {
    const now = Date.now();
    const dayAgo = now - 24 * 60 * 60 * 1000;

    let actualBlocks24h = 0;
    let recentBlocks: { key: string; ts: number; reason: string }[] = [];
    try {
      const blockRow = await queryOne<{ count: string }>(
        `SELECT count(*)::text AS count FROM rate_blocks WHERE ts > $1`,
        [dayAgo]
      );
      actualBlocks24h = Number(blockRow?.count || 0);

      const blockList = await query<{ key: string; ts: string; reason: string }>(
        `SELECT key, ts::text, COALESCE(reason, 'rate_limit_exceeded') AS reason FROM rate_blocks WHERE ts > $1 ORDER BY ts DESC LIMIT 20`,
        [dayAgo]
      );
      recentBlocks = blockList.map((r) => ({ key: r.key, ts: Number(r.ts), reason: r.reason }));
    } catch {
      // Table may not exist yet prior to migration run
    }

    const rateRow = await queryOne<{ count: string; keys: string }>(
      `SELECT count(*)::text AS count, count(DISTINCT key)::text AS keys FROM rate_events WHERE ts > $1`,
      [dayAgo]
    );

    const recentRateEvents = await query<{ key: string; ts: string }>(
      `SELECT key, ts::text FROM rate_events WHERE ts > $1 ORDER BY ts DESC LIMIT 20`,
      [dayAgo]
    );

    const auditsRow = await queryOne<{ total: string; waf_blocked: string }>(
      `SELECT count(*)::text AS total,
              count(*) FILTER (WHERE data->'technicalAudit'->'probes' @> '[{"isBlockedByWaf":true}]'
                                 OR jsonb_array_length(COALESCE(data->'enginesFailed', '[]'::jsonb)) > 0)::text AS waf_blocked
       FROM audits
       WHERE ts > now() - interval '24 hours'`
    );

    return {
      rateEvents24h: Number(rateRow?.count || 0),
      blockedKeys24h: Number(rateRow?.keys || 0),
      recentRateEvents: recentRateEvents.map((r) => ({ key: r.key, ts: Number(r.ts) })),
      wafBlockedScans24h: Number(auditsRow?.waf_blocked || 0),
      totalScans24h: Number(auditsRow?.total || 0),
      actualBlocks24h,
      recentBlocks,
    };
  }

  // ─── SETTINGS (operator-owned; API keys encrypted at rest) ───

  private static settingsFallback(parsed: AppSettings = {}): AppSettings {
    return {
      ...parsed,
      openaiApiKey: parsed.openaiApiKey || process.env.OPENAI_API_KEY || '',
      anthropicApiKey: parsed.anthropicApiKey || process.env.ANTHROPIC_API_KEY || '',
      geminiApiKey: parsed.geminiApiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '',
      perplexityApiKey: parsed.perplexityApiKey || process.env.PERPLEXITY_API_KEY || '',
      serpApiKey: parsed.serpApiKey || process.env.SERPAPI_KEY || '',
      dataForSeoApiKey: parsed.dataForSeoApiKey || process.env.DATAFORSEO_API_KEY || '',
      useDataForSeo:
        parsed.useDataForSeo !== undefined
          ? Boolean(parsed.useDataForSeo)
          : Boolean(parsed.dataForSeoApiKey || process.env.DATAFORSEO_API_KEY),
      ollamaBaseUrl: parsed.ollamaBaseUrl || process.env.OLLAMA_BASE_URL || 'http://localhost:11434',
      defaultLocale: parsed.defaultLocale || 'en',
      agencyName: parsed.agencyName || 'GEO-open',
      agencyWebsite: parsed.agencyWebsite || '',
      agencyTagline: parsed.agencyTagline || 'Pooblaščeni partner za optimizacijo v generativnih AI iskalnikih',
      judgeEngine: parsed.judgeEngine || 'openai',
      judgeModel: parsed.judgeModel || 'gpt-6-luna',
      promptGeneratorEngine: parsed.promptGeneratorEngine || 'openai',
      promptGeneratorModel: parsed.promptGeneratorModel || 'gpt-6-luna',
      scrapingApiKey: parsed.scrapingApiKey || process.env.FIRECRAWL_API_KEY || '',
    };
  }

  static async getSettings(): Promise<AppSettings> {
    try {
      const row = await queryOne<{ data: any }>(`SELECT data FROM settings WHERE id = 'global'`);
      const parsed: any = { ...(row?.data || {}) };
      for (const f of SECRET_SETTING_FIELDS) {
        if (typeof parsed[f] === 'string' && parsed[f]) {
          try {
            parsed[f] = decryptSecret(parsed[f]);
          } catch {
            parsed[f] = ''; // wrong/rotated key: fail closed instead of leaking ciphertext
          }
        }
      }
      return this.settingsFallback(parsed);
    } catch {
      return this.settingsFallback();
    }
  }

  static async saveSettings(settings: AppSettings): Promise<void> {
    const data: any = { ...settings };
    for (const f of SECRET_SETTING_FIELDS) {
      if (typeof data[f] === 'string' && data[f]) data[f] = encryptSecret(data[f]);
    }
    await query(
      `INSERT INTO settings (id, data) VALUES ('global', $1)
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
      [JSON.stringify(data)]
    );
  }

  // ─── PER-TENANT WHITE-LABEL BRANDING (strictly isolated by user_id) ───

  static async getUserBranding(userId?: string): Promise<UserBranding> {
    if (!userId || !process.env.DATABASE_URL) {
      return { agencyName: '', agencyTagline: '', agencyWebsite: '', agencyEmail: '', agencyLogoUrl: '' };
    }
    const row = await queryOne<{
      agency_name: string;
      agency_tagline: string;
      agency_website: string;
      agency_email: string;
      agency_logo_url: string;
      updated_at: string;
    }>(
      `SELECT agency_name, agency_tagline, agency_website, agency_email, agency_logo_url, updated_at
         FROM user_branding
        WHERE user_id = $1`,
      [userId]
    );
    if (!row) {
      return { agencyName: '', agencyTagline: '', agencyWebsite: '', agencyEmail: '', agencyLogoUrl: '' };
    }
    return {
      agencyName: row.agency_name || '',
      agencyTagline: row.agency_tagline || '',
      agencyWebsite: row.agency_website || '',
      agencyEmail: row.agency_email || '',
      agencyLogoUrl: row.agency_logo_url || '',
      updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : undefined,
    };
  }

  static async saveUserBranding(userId: string, branding: Partial<UserBranding>): Promise<UserBranding> {
    if (!userId) {
      throw new Error('userId is required to save branding');
    }
    const current = await this.getUserBranding(userId);
    const next: UserBranding = {
      agencyName: branding.agencyName !== undefined ? branding.agencyName : current.agencyName,
      agencyTagline: branding.agencyTagline !== undefined ? branding.agencyTagline : current.agencyTagline,
      agencyWebsite: branding.agencyWebsite !== undefined ? branding.agencyWebsite : current.agencyWebsite,
      agencyEmail: branding.agencyEmail !== undefined ? branding.agencyEmail : current.agencyEmail,
      agencyLogoUrl: branding.agencyLogoUrl !== undefined ? branding.agencyLogoUrl : current.agencyLogoUrl,
    };
    const row = await queryOne<{
      agency_name: string;
      agency_tagline: string;
      agency_website: string;
      agency_email: string;
      agency_logo_url: string;
      updated_at: string;
    }>(
      `INSERT INTO user_branding (user_id, agency_name, agency_tagline, agency_website, agency_email, agency_logo_url)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (user_id) DO UPDATE SET
         agency_name = EXCLUDED.agency_name,
         agency_tagline = EXCLUDED.agency_tagline,
         agency_website = EXCLUDED.agency_website,
         agency_email = EXCLUDED.agency_email,
         agency_logo_url = EXCLUDED.agency_logo_url,
         updated_at = now()
       RETURNING agency_name, agency_tagline, agency_website, agency_email, agency_logo_url, updated_at`,
      [userId, next.agencyName, next.agencyTagline, next.agencyWebsite, next.agencyEmail, next.agencyLogoUrl]
    );
    return {
      agencyName: row?.agency_name ?? next.agencyName,
      agencyTagline: row?.agency_tagline ?? next.agencyTagline,
      agencyWebsite: row?.agency_website ?? next.agencyWebsite,
      agencyEmail: row?.agency_email ?? next.agencyEmail,
      agencyLogoUrl: row?.agency_logo_url ?? next.agencyLogoUrl,
      updatedAt: row?.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString(),
    };
  }

  static async deleteUserBranding(userId: string): Promise<void> {
    if (!userId) return;
    await query(`DELETE FROM user_branding WHERE user_id = $1`, [userId]);
  }

  // ─── COMPANIES / CLIENT WORKSPACES (tenant-scoped) ───

  static async getCompanies(userId?: string, options?: { allowAllTenants?: boolean; ownOnly?: boolean }): Promise<CompanyProfile[]> {
    if (!process.env.DATABASE_URL) return [];
    await seedDefaultCompanies();
    if (!userId) {
      if (options?.allowAllTenants) {
        const rows = await query('SELECT * FROM companies ORDER BY is_default ASC, created_at DESC');
        return rows.map(mapCompany);
      }
      // Anonymous callers only see default / sample companies
      const rows = await query('SELECT * FROM companies WHERE is_default ORDER BY created_at DESC');
      return rows.map(mapCompany);
    }
    if (!options?.ownOnly && await isAdminUser(userId)) {
      const rows = await query('SELECT * FROM companies ORDER BY is_default ASC, created_at DESC');
      return rows.map(mapCompany);
    }
    // Members: ONLY their own companies! Never leak other tenants' or sample companies into a customer workspace.
    const rows = await query(
      'SELECT * FROM companies WHERE user_id = $1 ORDER BY created_at DESC',
      [userId]
    );
    return rows.map(mapCompany);
  }

  static async getCompanyById(id: string, userId?: string, options?: { allowAllTenants?: boolean; ownOnly?: boolean }): Promise<CompanyProfile | null> {
    const companies = await this.getCompanies(userId, options);
    return companies.find((c) => c.id === id || c.name.toLowerCase() === id.toLowerCase()) || null;
  }

  static async saveCompany(company: CompanyProfile, userId?: string): Promise<CompanyProfile> {
    const now = new Date().toISOString();
    const existing = company.id ? await queryOne('SELECT * FROM companies WHERE id = $1', [company.id]) : null;

    if (existing) {
      const admin = await isAdminUser(userId);
      if (!admin && (existing.is_default || (existing.user_id && existing.user_id !== userId))) {
        return mapCompany(existing); // not yours: silently refuse to modify
      }
      const merged = { ...existing.data, ...company, updatedAt: now };
      const row = await queryOne(
        'UPDATE companies SET data = $2, updated_at = now() WHERE id = $1 RETURNING *',
        [company.id, JSON.stringify(merged)]
      );
      return mapCompany(row);
    }

    const id = company.id || `cmp_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    const created: CompanyProfile = {
      ...company,
      id,
      userId: userId || undefined,
      isDefault: false,
      // Enforce daily monitoring OFF by default across every company creation path
      isMonitoringEnabled: company.isMonitoringEnabled === true,
      createdAt: company.createdAt || now,
      updatedAt: now,
    };
    const row = await queryOne(
      'INSERT INTO companies (id, user_id, is_default, data) VALUES ($1,$2,false,$3) RETURNING *',
      [id, userId || null, JSON.stringify(created)]
    );
    return mapCompany(row);
  }

  static async deleteCompany(id: string, userId?: string): Promise<boolean> {
    if (!userId) return false;
    const target = await queryOne('SELECT * FROM companies WHERE id = $1', [id]);
    if (!target) return false;
    const admin = await isAdminUser(userId);
    if (!admin && (target.is_default || target.user_id !== userId)) return false;
    // Remove every lookup/audit belonging to this company too
    if (!target.is_default) {
      if (admin) {
        await query(`DELETE FROM audits WHERE data->>'companyId' = $1`, [id]);
      } else {
        await query(`DELETE FROM audits WHERE data->>'companyId' = $1 AND user_id = $2`, [id, userId]);
      }
    }
    await query('DELETE FROM companies WHERE id = $1', [id]);
    return true;
  }

  static async getAuditsByCompany(companyIdOrName: string, userId?: string, options?: { allowAllTenants?: boolean; ownOnly?: boolean }): Promise<GEOScoreResult[]> {
    const audits = await this.getAudits(userId, 500, options);
    const q = companyIdOrName.toLowerCase().trim();
    return audits.filter(
      (a) =>
        (a.companyId && a.companyId.toLowerCase() === q) ||
        (a.companyName && a.companyName.toLowerCase() === q) ||
        a.brandName.toLowerCase().includes(q) ||
        a.targetUrl.toLowerCase().includes(q)
    );
  }

  static calculateRankDrift(baseAudit: GEOScoreResult, currentAudit: GEOScoreResult): RankDriftItem[] {
    const drift: RankDriftItem[] = [];
    const baseObs = baseAudit.observations || [];
    const currObs = currentAudit.observations || [];

    currObs.forEach((curr, idx) => {
      const base = baseObs.find((b) => b.engine === curr.engine && b.promptText === curr.promptText) || baseObs[idx];

      const prevPos = base?.position ?? null;
      const currPos = curr.position ?? null;
      const prevCited = base?.cited ?? false;
      const currCited = curr.cited ?? false;

      let type: RankDriftItem['type'] = 'stable';
      let message = 'Uvrstitev je stabilna.';

      if (!prevCited && currCited) {
        type = 'new_citation';
        message = `${curr.engine}: Znamka je pridobila novo priporočilo/citat!`;
      } else if (prevCited && !currCited) {
        type = 'lost_citation';
        message = `${curr.engine}: Znamka je izgubila priporočilo pri tej poizvedbi.`;
      } else if (prevPos !== null && currPos !== null) {
        if (currPos < prevPos) {
          type = 'improved';
          message = `${curr.engine}: Napredek za ${prevPos - currPos} mest (#${prevPos} ➔ #${currPos}).`;
        } else if (currPos > prevPos) {
          type = 'declined';
          message = `${curr.engine}: Padec za ${currPos - prevPos} mest (#${prevPos} ➔ #${currPos}).`;
        }
      }

      drift.push({
        queryIndex: idx + 1,
        promptText: curr.promptText,
        engine: curr.engine,
        previousPosition: prevPos,
        currentPosition: currPos,
        previousCited: prevCited,
        currentCited: currCited,
        type,
        message,
      });
    });

    return drift;
  }

  // ─── FREE PUBLIC SCANS LOG (widget & external API) ───

  static async getFreeScanLogs(limit = 1000): Promise<FreeScanLogItem[]> {
    const rows = await query('SELECT data FROM free_scans ORDER BY ts DESC LIMIT $1', [limit]);
    return rows.map((r) => r.data);
  }

  static async recordFreeScanLog(
    entry: Omit<FreeScanLogItem, 'id' | 'timestamp'> & { id?: string; timestamp?: string }
  ): Promise<FreeScanLogItem> {
    const newEntry: FreeScanLogItem = {
      id: entry.id || `fscan_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      timestamp: entry.timestamp || new Date().toISOString(),
      ...entry,
    } as FreeScanLogItem;
    await query('INSERT INTO free_scans (id, ts, data) VALUES ($1,$2,$3) ON CONFLICT (id) DO NOTHING', [
      newEntry.id,
      newEntry.timestamp,
      JSON.stringify(newEntry),
    ]);
    // Keep the table bounded
    await query('DELETE FROM free_scans WHERE id NOT IN (SELECT id FROM free_scans ORDER BY ts DESC LIMIT 5000)');
    return newEntry;
  }

  static async deleteFreeScanLog(id: string): Promise<boolean> {
    await query('DELETE FROM free_scans WHERE id = $1', [id]);
    return true;
  }

  static async clearFreeScanLogs(): Promise<void> {
    await query('DELETE FROM free_scans');
  }

  // ─── GDPR ───

  /** Everything we hold about a user, as one JSON document (data-portability request). */
  static async exportUserData(userId: string): Promise<Record<string, unknown> | null> {
    const user = await this.getUserById(userId);
    if (!user) return null;
    const [companies, audits, spend, branding] = await Promise.all([
      query('SELECT data FROM companies WHERE user_id = $1', [userId]),
      query('SELECT data FROM audits WHERE user_id = $1 ORDER BY ts DESC', [userId]),
      query('SELECT data FROM spend_records WHERE user_id = $1 ORDER BY ts DESC', [userId]),
      this.getUserBranding(userId),
    ]);
    return {
      exportedAt: new Date().toISOString(),
      account: user,
      branding,
      companies: companies.map((r) => r.data),
      audits: audits.map((r) => r.data),
      spending: spend.map((r) => r.data),
    };
  }

  /** Right to erasure: removes the account and all tenant data (cascade), keeping only an anonymous audit-log entry. */
  static async deleteUserAccount(userId: string): Promise<boolean> {
    return withTransaction(async (q) => {
      const rows = await q('SELECT role FROM users WHERE id = $1', [userId]);
      if (!rows[0] || rows[0].role === 'admin') return false;
      await q('DELETE FROM spend_records WHERE user_id = $1', [userId]);
      await q('DELETE FROM users WHERE id = $1', [userId]);
      await q(`INSERT INTO audit_log (actor_id, action, target) VALUES ($1, 'account.self_deleted', $1)`, [userId]);
      return true;
    });
  }

  // ─── ADMIN AUDIT LOG ───

  static async logAction(action: string, opts: { actorId?: string; target?: string; ip?: string; meta?: Record<string, unknown> } = {}): Promise<void> {
    try {
      await query('INSERT INTO audit_log (actor_id, action, target, ip_address, meta) VALUES ($1,$2,$3,$4,$5)', [
        opts.actorId || null,
        action,
        opts.target || null,
        opts.ip || null,
        JSON.stringify(opts.meta || {}),
      ]);
    } catch (err) {
      console.error('[audit-log] failed to write', action, err);
    }
  }

  static async getActionLog(limit = 200): Promise<any[]> {
    return query('SELECT * FROM audit_log ORDER BY ts DESC LIMIT $1', [limit]);
  }

  // ─── B2B VISITOR LEADS ───

  static async getB2BLeads(opts: {
    filter?: 'all' | 'companies' | 'scans' | 'pricing' | 'residential';
    search?: string;
    limit?: number;
  } = {}): Promise<B2BLead[]> {
    const limit = opts.limit || 200;
    let whereClause = 'WHERE 1=1';
    const params: any[] = [];

    if (opts.filter === 'companies') {
      whereClause += ' AND is_residential = false';
    } else if (opts.filter === 'scans') {
      whereClause += ' AND (array_length(scanned_domains, 1) > 0 OR last_scanned_domain IS NOT NULL)';
    } else if (opts.filter === 'pricing') {
      whereClause += ' AND visited_pricing = true';
    } else if (opts.filter === 'residential') {
      whereClause += ' AND is_residential = true';
    }

    if (opts.search && opts.search.trim()) {
      params.push(`%${opts.search.trim()}%`);
      whereClause += ` AND (company_name ILIKE $${params.length} OR city ILIKE $${params.length} OR last_scanned_domain ILIKE $${params.length} OR ip_address ILIKE $${params.length})`;
    }

    params.push(limit);
    const sql = `
      SELECT
        id,
        ip_address AS "ipAddress",
        ip_hash AS "ipHash",
        company_name AS "companyName",
        company_domain AS "companyDomain",
        asn,
        isp,
        city,
        region,
        country,
        country_code AS "countryCode",
        is_residential AS "isResidential",
        scanned_domains AS "scannedDomains",
        last_scanned_domain AS "lastScannedDomain",
        visited_pricing AS "visitedPricing",
        visited_docs AS "visitedDocs",
        page_views AS "pageViews",
        first_seen_at AS "firstSeenAt",
        last_seen_at AS "lastSeenAt",
        user_agent AS "userAgent",
        referer
      FROM b2b_leads
      ${whereClause}
      ORDER BY last_seen_at DESC
      LIMIT $${params.length}
    `;

    return query<B2BLead>(sql, params);
  }

  static async getB2BLeadStats(): Promise<B2BLeadStats> {
    const rows = await query<{
      total_leads: string;
      unique_companies: string;
      companies_with_scans: string;
      visited_pricing_count: string;
      total_page_views: string;
    }>(`
      SELECT
        count(*)::text AS total_leads,
        count(*) FILTER (WHERE is_residential = false)::text AS unique_companies,
        count(*) FILTER (WHERE array_length(scanned_domains, 1) > 0 OR last_scanned_domain IS NOT NULL)::text AS companies_with_scans,
        count(*) FILTER (WHERE visited_pricing = true)::text AS visited_pricing_count,
        COALESCE(sum(page_views), 0)::text AS total_page_views
      FROM b2b_leads
    `);

    const r = rows[0] || {};
    return {
      totalLeads: parseInt(r.total_leads || '0', 10),
      uniqueCompanies: parseInt(r.unique_companies || '0', 10),
      companiesWithScans: parseInt(r.companies_with_scans || '0', 10),
      visitedPricingCount: parseInt(r.visited_pricing_count || '0', 10),
      totalPageViews: parseInt(r.total_page_views || '0', 10),
    };
  }

  static async deleteB2BLead(id: string): Promise<boolean> {
    await query('DELETE FROM b2b_leads WHERE id = $1', [id]);
    return true;
  }

  static async clearB2BLeads(): Promise<void> {
    await query('DELETE FROM b2b_leads');
  }
}