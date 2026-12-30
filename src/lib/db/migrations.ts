/**
 * Schema migrations. Embedded as TS strings (not .sql files) so they ship inside the
 * Next.js build / Docker image without needing the src folder at runtime.
 * NEVER edit a migration that has been applied in production: add a new one.
 */
export interface Migration {
  id: string;
  sql: string;
}

export const MIGRATIONS: Migration[] = [
  {
    id: '001_init',
    sql: `
CREATE TABLE users (
  id                 text PRIMARY KEY,
  name               text NOT NULL,
  email              text,
  email_verified     boolean NOT NULL DEFAULT false,
  image              text,
  invite_code        text,
  password_hash      text,
  role               text NOT NULL DEFAULT 'member' CHECK (role IN ('admin','member')),
  plan               text NOT NULL DEFAULT 'individual',
  max_sites          integer NOT NULL DEFAULT 3,
  spend_limit_usd    double precision NOT NULL DEFAULT 2.5,
  current_spend_usd  double precision NOT NULL DEFAULT 0,
  status             text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
  has_completed_tour boolean NOT NULL DEFAULT false,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  last_active_at     timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_uq ON users (lower(email)) WHERE email IS NOT NULL;
CREATE UNIQUE INDEX users_invite_uq ON users (upper(invite_code)) WHERE invite_code IS NOT NULL;

-- Better Auth tables (client email / magic-link login). Column names are mapped in src/lib/auth-client-config.
CREATE TABLE sessions (
  id          text PRIMARY KEY,
  user_id     text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token       text NOT NULL UNIQUE,
  expires_at  timestamptz NOT NULL,
  ip_address  text,
  user_agent  text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_idx ON sessions (user_id);

CREATE TABLE accounts (
  id                      text PRIMARY KEY,
  user_id                 text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_id              text NOT NULL,
  provider_id             text NOT NULL,
  access_token            text,
  refresh_token           text,
  id_token                text,
  access_token_expires_at timestamptz,
  refresh_token_expires_at timestamptz,
  scope                   text,
  password                text,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX accounts_user_idx ON accounts (user_id);

CREATE TABLE verifications (
  id          text PRIMARY KEY,
  identifier  text NOT NULL,
  value       text NOT NULL,
  expires_at  timestamptz NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX verifications_identifier_idx ON verifications (identifier);

-- Admin-app sessions (separate from client sessions; revocable)
CREATE TABLE admin_sessions (
  id          text PRIMARY KEY,
  user_id     text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  text NOT NULL UNIQUE,
  expires_at  timestamptz NOT NULL,
  ip_address  text,
  user_agent  text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE companies (
  id          text PRIMARY KEY,
  user_id     text REFERENCES users(id) ON DELETE CASCADE,
  is_default  boolean NOT NULL DEFAULT false,
  data        jsonb NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX companies_user_idx ON companies (user_id);

CREATE TABLE audits (
  id                text PRIMARY KEY,
  user_id           text REFERENCES users(id) ON DELETE CASCADE,
  is_sample         boolean NOT NULL DEFAULT false,
  is_archived       boolean NOT NULL DEFAULT false,
  hidden_for_users  text[] NOT NULL DEFAULT '{}',
  ts                timestamptz NOT NULL DEFAULT now(),
  data              jsonb NOT NULL
);
CREATE INDEX audits_user_ts_idx ON audits (user_id, ts DESC);
CREATE INDEX audits_ts_idx ON audits (ts DESC);

CREATE TABLE spend_records (
  id          text PRIMARY KEY,
  user_id     text REFERENCES users(id) ON DELETE SET NULL,
  audit_id    text,
  ts          timestamptz NOT NULL DEFAULT now(),
  data        jsonb NOT NULL
);
CREATE INDEX spend_ts_idx ON spend_records (ts DESC);

CREATE TABLE free_scans (
  id          text PRIMARY KEY,
  ts          timestamptz NOT NULL DEFAULT now(),
  data        jsonb NOT NULL
);
CREATE INDEX free_scans_ts_idx ON free_scans (ts DESC);

-- Global (operator-owned) settings; API keys inside are encrypted at rest by the application
CREATE TABLE settings (
  id          text PRIMARY KEY,
  data        jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- Rate limiting / lockouts shared by every process and surviving restarts
CREATE TABLE rate_events (
  key         text NOT NULL,
  ts          bigint NOT NULL
);
CREATE INDEX rate_events_key_ts_idx ON rate_events (key, ts);

CREATE TABLE audit_log (
  id          bigserial PRIMARY KEY,
  ts          timestamptz NOT NULL DEFAULT now(),
  actor_id    text,
  action      text NOT NULL,
  target      text,
  ip_address  text,
  meta        jsonb NOT NULL DEFAULT '{}'
);
CREATE INDEX audit_log_ts_idx ON audit_log (ts DESC);
`,
  },
  {
    id: '002_auth_rate_limits',
    sql: `
CREATE TABLE rate_limits (
  id            text PRIMARY KEY,
  key           text NOT NULL UNIQUE,
  count         integer NOT NULL,
  last_request  bigint NOT NULL
);
`,
  },
  {
    id: '003_stripe_billing',
    sql: `
ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_customer_id text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS stripe_subscription_id text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS subscription_status text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS current_period_end timestamptz;
CREATE INDEX IF NOT EXISTS users_stripe_cust_idx ON users (stripe_customer_id);
CREATE INDEX IF NOT EXISTS users_stripe_sub_idx ON users (stripe_subscription_id);
`,
  },
  {
    id: '004_credits',
    sql: `
-- Purchased (top-up) credits live in USD cost terms, same unit as spend_limit_usd (1 credit = $0.005).
ALTER TABLE users ADD COLUMN IF NOT EXISTS bonus_balance_usd double precision NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS bonus_expires_at timestamptz;
-- Anchor of the current monthly credit period (also drives monthly reset for yearly subscribers).
ALTER TABLE users ADD COLUMN IF NOT EXISTS credits_period_start timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS credit_ledger (
  id          bigserial PRIMARY KEY,
  user_id     text REFERENCES users(id) ON DELETE CASCADE,
  ts          timestamptz NOT NULL DEFAULT now(),
  kind        text NOT NULL CHECK (kind IN ('usage','monitoring','topup','bonus','reset')),
  source      text,
  credits     integer NOT NULL DEFAULT 0,
  cost_usd    double precision NOT NULL DEFAULT 0,
  meta        jsonb NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS credit_ledger_user_ts_idx ON credit_ledger (user_id, ts DESC);
CREATE INDEX IF NOT EXISTS credit_ledger_kind_ts_idx ON credit_ledger (kind, ts DESC);

-- Daily/periodic automatic monitoring results (do NOT consume user credits).
CREATE TABLE IF NOT EXISTS monitoring_runs (
  id          text PRIMARY KEY,
  user_id     text REFERENCES users(id) ON DELETE CASCADE,
  company_id  text NOT NULL,
  ts          timestamptz NOT NULL DEFAULT now(),
  score       double precision,
  cost_usd    double precision NOT NULL DEFAULT 0,
  data        jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS monitoring_runs_company_ts_idx ON monitoring_runs (company_id, ts DESC);
CREATE INDEX IF NOT EXISTS monitoring_runs_user_ts_idx ON monitoring_runs (user_id, ts DESC);

-- Paying subscribers get the new credit allowance of their plan (unpaid/trial users keep their trial cap).
UPDATE users SET spend_limit_usd = CASE plan WHEN 'agency' THEN 40.0 WHEN 'pro' THEN 17.5 ELSE 7.5 END
 WHERE role <> 'admin' AND subscription_status IN ('active','trialing');
`,
  },
  {
    id: '005_api_call_logs',
    sql: `
CREATE TABLE IF NOT EXISTS api_call_logs (
  id              text PRIMARY KEY,
  ts              timestamptz NOT NULL DEFAULT now(),
  engine          text NOT NULL,
  model           text,
  status          text NOT NULL CHECK (status IN ('success', 'failed')),
  error_message   text,
  prompt_text     text,
  target_domain   text,
  cost_usd        double precision NOT NULL DEFAULT 0,
  tokens_in       integer NOT NULL DEFAULT 0,
  tokens_out      integer NOT NULL DEFAULT 0,
  latency_ms      integer NOT NULL DEFAULT 0,
  audit_id        text,
  user_id         text REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS api_call_logs_ts_idx ON api_call_logs (ts DESC);
CREATE INDEX IF NOT EXISTS api_call_logs_status_ts_idx ON api_call_logs (status, ts DESC);
CREATE INDEX IF NOT EXISTS api_call_logs_engine_ts_idx ON api_call_logs (engine, ts DESC);
CREATE INDEX IF NOT EXISTS api_call_logs_domain_ts_idx ON api_call_logs (target_domain, ts DESC);
`,
  },
  {
    id: '006_rate_blocks',
    sql: `
CREATE TABLE IF NOT EXISTS rate_blocks (
  id              bigserial PRIMARY KEY,
  key             text NOT NULL,
  ts              bigint NOT NULL,
  reason          text NOT NULL DEFAULT 'rate_limit_exceeded'
);
CREATE INDEX IF NOT EXISTS rate_blocks_ts_idx ON rate_blocks (ts DESC);
CREATE INDEX IF NOT EXISTS rate_blocks_key_ts_idx ON rate_blocks (key, ts DESC);
`,
  },
  {
    id: '007_b2b_leads',
    sql: `
CREATE TABLE IF NOT EXISTS b2b_leads (
  id                  text PRIMARY KEY,
  ip_address          text NOT NULL,
  ip_hash             text NOT NULL,
  company_name        text,
  company_domain      text,
  asn                 text,
  isp                 text,
  city                text,
  region              text,
  country             text,
  country_code        text,
  is_residential      boolean NOT NULL DEFAULT false,
  scanned_domains     text[] NOT NULL DEFAULT '{}',
  last_scanned_domain text,
  visited_pricing     boolean NOT NULL DEFAULT false,
  visited_docs        boolean NOT NULL DEFAULT false,
  page_views          integer NOT NULL DEFAULT 1,
  first_seen_at       timestamptz NOT NULL DEFAULT now(),
  last_seen_at        timestamptz NOT NULL DEFAULT now(),
  user_agent          text,
  referer             text,
  raw_meta            jsonb NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS b2b_leads_last_seen_idx ON b2b_leads (last_seen_at DESC);
CREATE INDEX IF NOT EXISTS b2b_leads_company_idx ON b2b_leads (company_name);
CREATE INDEX IF NOT EXISTS b2b_leads_ip_hash_idx ON b2b_leads (ip_hash);
CREATE INDEX IF NOT EXISTS b2b_leads_is_residential_idx ON b2b_leads (is_residential);
`,
  },
  {
    id: '008_user_branding',
    sql: `
CREATE TABLE IF NOT EXISTS user_branding (
  user_id         text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  agency_name     text NOT NULL DEFAULT '',
  agency_tagline  text NOT NULL DEFAULT '',
  agency_website  text NOT NULL DEFAULT '',
  agency_email    text NOT NULL DEFAULT '',
  agency_logo_url text NOT NULL DEFAULT '',
  updated_at      timestamptz NOT NULL DEFAULT now()
);
`,
  },
];

