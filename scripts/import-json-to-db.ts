/**
 * One-off, idempotent import of the legacy `.geo_data/*.json` files into Postgres.
 *
 *   npm run db:import              # import
 *   npm run db:import -- --dry-run # show what would be imported
 *
 * Safe to run more than once (ON CONFLICT DO NOTHING / DO UPDATE).
 * Legacy audits and companies without an owner become shared, read-only samples / operator-only rows.
 */
import fs from 'fs';
import path from 'path';
import { query, getPool } from '../src/lib/db/pool';
import { encryptSecret } from '../src/lib/security/secret-box';

const DRY = process.argv.includes('--dry-run');
const DATA_DIR = process.env.GEO_DATA_DIR || path.join(process.cwd(), '.geo_data');
const SECRET_FIELDS = ['openaiApiKey', 'anthropicApiKey', 'geminiApiKey', 'perplexityApiKey', 'serpApiKey', 'scrapingApiKey'];

function readJson<T>(file: string, fallback: T): T {
  const p = path.join(DATA_DIR, file);
  if (!fs.existsSync(p)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(p, 'utf-8')) as T;
  } catch (err) {
    console.warn(`! could not parse ${file}:`, (err as Error).message);
    return fallback;
  }
}

async function main() {
  console.log(`Importing from ${DATA_DIR}${DRY ? ' (dry run)' : ''}`);
  const counts: Record<string, number> = {};
  const bump = (k: string) => (counts[k] = (counts[k] || 0) + 1);

  // Users
  const users = readJson<any[]>('users.json', []);
  const userIds = new Set<string>();
  for (const u of users) {
    userIds.add(u.id);
    bump('users');
    if (DRY) continue;
    await query(
      `INSERT INTO users (id, name, email, invite_code, password_hash, role, plan, max_sites,
                          spend_limit_usd, current_spend_usd, status, has_completed_tour, created_at, last_active_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       ON CONFLICT (id) DO NOTHING`,
      [
        u.id,
        u.name,
        u.email ? String(u.email).toLowerCase() : null,
        u.inviteCode || null,
        u.passwordHash || null,
        u.role === 'admin' ? 'admin' : 'member',
        u.plan || (u.role === 'admin' ? 'agency' : 'individual'),
        typeof u.maxSites === 'number' ? u.maxSites : u.role === 'admin' ? 999 : 3,
        u.spendLimitUsd ?? 2.5,
        u.currentSpendUsd ?? 0,
        u.status === 'suspended' ? 'suspended' : 'active',
        !!u.hasCompletedTour,
        u.createdAt || new Date().toISOString(),
        u.lastActiveAt || new Date().toISOString(),
      ]
    );
  }

  // Companies
  const companies = readJson<any[]>('companies.json', []);
  for (const c of companies) {
    bump('companies');
    if (DRY) continue;
    const owner = c.userId && userIds.has(c.userId) ? c.userId : 'usr_admin';
    await query(
      `INSERT INTO companies (id, user_id, is_default, data, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING`,
      [c.id, owner, false, JSON.stringify(c), c.createdAt || new Date().toISOString(), c.updatedAt || new Date().toISOString()]
    );
  }

  // Audits (one file each)
  const auditsDir = path.join(DATA_DIR, 'audits');
  if (fs.existsSync(auditsDir)) {
    for (const f of fs.readdirSync(auditsDir).filter((x) => x.endsWith('.json') && !x.startsWith('test_'))) {
      try {
        const a = JSON.parse(fs.readFileSync(path.join(auditsDir, f), 'utf-8'));
        bump('audits');
        if (DRY) continue;
        const owner = a.userId && userIds.has(a.userId) ? a.userId : 'usr_admin';
        await query(
          `INSERT INTO audits (id, user_id, is_sample, is_archived, hidden_for_users, ts, data)
           VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO NOTHING`,
          [a.id, owner, false, !!a.isArchived, a.hiddenForUsers || [], a.timestamp || new Date().toISOString(), JSON.stringify(a)]
        );
      } catch (err) {
        console.warn(`! skipped audit ${f}:`, (err as Error).message);
      }
    }
  }

  // Spending
  for (const s of readJson<any[]>('spending.json', [])) {
    bump('spend_records');
    if (DRY) continue;
    await query(
      `INSERT INTO spend_records (id, user_id, audit_id, ts, data) VALUES ($1,NULL,$2,$3,$4) ON CONFLICT (id) DO NOTHING`,
      [s.id, s.auditId || null, s.timestamp || new Date().toISOString(), JSON.stringify(s)]
    );
  }

  // Free scans
  for (const s of readJson<any[]>('free_scans.json', [])) {
    bump('free_scans');
    if (DRY) continue;
    await query(`INSERT INTO free_scans (id, ts, data) VALUES ($1,$2,$3) ON CONFLICT (id) DO NOTHING`, [
      s.id,
      s.timestamp || new Date().toISOString(),
      JSON.stringify(s),
    ]);
  }

  // Settings (API keys get encrypted on the way in)
  const settings = readJson<Record<string, any> | null>('settings.json', null);
  if (settings) {
    bump('settings');
    if (!DRY) {
      for (const f of SECRET_FIELDS) if (settings[f]) settings[f] = encryptSecret(settings[f]);
      await query(
        `INSERT INTO settings (id, data) VALUES ('global', $1) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
        [JSON.stringify(settings)]
      );
    }
  }

  console.log(DRY ? 'Would import:' : 'Imported:', counts);
  await getPool().end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
