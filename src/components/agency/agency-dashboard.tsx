'use client';

// ─── AGENCY COMMAND CENTER ───
// The "no brand selected" view. An agency opens the app and sees its whole
// book of business: every client, how many scans each has had, who is
// performing best, and who is slipping.
//
// All numbers come from buildAgencyOverview() — this file only renders.

import * as React from 'react';
import type { GEOScoreResult, CompanyProfile, UserBranding } from '@/lib/types';
import { WhiteLabelCard } from './white-label-card';
import { LocalSettingsPanel } from './local-settings-panel';
import { AnalyticsLogsPanel } from './analytics-logs-panel';
import { buildAgencyOverview, type ClientSummary } from '@/lib/analytics/aggregate';
import {
  gradeTone,
  deltaTone,
  type Grade,
} from '@/lib/analytics/format';
import { useI18n, type Language } from '@/lib/i18n/context';

function intlLocale(locale: Language): string {
  return locale === 'sl' ? 'sl-SI' : 'en-US';
}

function fmtNum(n: number | null | undefined, locale: Language, digits = 0): string {
  if (n == null || !Number.isFinite(n)) return '—';
  return new Intl.NumberFormat(intlLocale(locale), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(n);
}

function fmtScore(n: number | null | undefined, locale: Language): string {
  return fmtNum(n, locale, 1);
}

function fmtDelta(n: number | null | undefined, locale: Language, digits = 1): string {
  if (n == null || !Number.isFinite(n)) return '—';
  const sign = n > 0 ? '+' : n < 0 ? '−' : '';
  return `${sign}${fmtNum(Math.abs(n), locale, digits)}`;
}

function fmtUsd(n: number | null | undefined, locale: Language): string {
  if (n == null || !Number.isFinite(n)) return '$0.00';
  return new Intl.NumberFormat(intlLocale(locale), {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

function fmtDate(iso: string | null | undefined, locale: Language): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(intlLocale(locale), {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
  }).format(d);
}

function fmtRelative(iso: string | null | undefined, locale: Language): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const rtf = new Intl.RelativeTimeFormat(intlLocale(locale), { numeric: 'auto' });
  const diffMs = d.getTime() - Date.now();
  const sec = Math.round(diffMs / 1000);
  const abs = Math.abs(sec);
  if (abs < 45) return locale === 'sl' ? 'pravkar' : 'just now';
  if (abs < 3600) return rtf.format(Math.round(sec / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(sec / 3600), 'hour');
  if (abs < 2592000) return rtf.format(Math.round(sec / 86400), 'day');
  if (abs < 31536000) return rtf.format(Math.round(sec / 2592000), 'month');
  return rtf.format(Math.round(sec / 31536000), 'year');
}
import { ClayCard, ClayWell, ClayChip, ClayButton } from '@/components/clay';
import { exportScanHistoryToCsv, downloadCsvFile } from '@/lib/analytics/export';
import { CREDIT_PACKS, TYPICAL_CREDITS, getUserCredits, usdToCredits } from '@/lib/constants/credits';
import { GEO_PLANS, getPlanLimits } from '@/lib/constants/plans';
import { FileSpreadsheet, Plus, Lock, ArrowUpRight, ArrowRight, Globe, Building2, Trash2, CreditCard, ExternalLink, ShieldCheck, Download, BarChart3, History, CheckCircle2, Coins, Wallet, Clock, Sparkles, Search } from 'lucide-react';

function fmtEngine(engine: string): string {
  const m: Record<string, string> = {
    chatgpt: 'ChatGPT',
    gemini: 'Gemini',
    perplexity: 'Perplexity',
    copilot: 'Copilot',
    claude: 'Claude',
    ollama: 'Ollama',
    google_aio: 'Google AIO',
    google_aimode: 'Google AI Mode',
  };
  return m[engine] || engine;
}


// ─── SMALL LOCAL PRIMITIVES ───

function CompanyFavicon({ name, domain, size = 24 }: { name: string; domain?: string | null; size?: number }) {
  const [failed, setFailed] = React.useState(false);
  const cleanDomain = (domain || '').replace(/^https?:\/\//i, '').replace(/\/.*$/, '').trim();
  const initials = (name || '?').trim().slice(0, 2).toUpperCase();
  if (!cleanDomain || failed) {
    return (
      <span
        className="inline-flex shrink-0 items-center justify-center rounded-md border border-zinc-200/80 bg-zinc-100 text-[10px] font-bold text-zinc-700"
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        {initials}
      </span>
    );
  }
  return (
    <img
      src={`/api/favicon?domain=${encodeURIComponent(cleanDomain)}`}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      onError={() => setFailed(true)}
      className="shrink-0 rounded-md border border-zinc-200/80 bg-white object-contain p-0.5"
      style={{ width: size, height: size }}
    />
  );
}


/** Inline SVG sparkline. No dependency, scales to its container. */
function Sparkline({ values, tone = 'var(--clay-lavender)' }: { values: number[]; tone?: string }) {
  if (values.length < 2) {
    return <div className="h-8 w-full" aria-hidden />;
  }
  const w = 100;
  const h = 32;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - ((v - min) / span) * (h - 6) - 3;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-8 w-full" aria-hidden>
      <polyline
        points={pts}
        fill="none"
        stroke={tone}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** One KPI in the top strip. */
function KpiTile({
  label,
  value,
  sub,
  tone = 'lavender',
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'lavender' | 'mint' | 'peach' | 'sky' | 'butter' | 'rose';
}) {
  return (
    <ClayCard pad="sm" className="flex flex-col justify-between gap-1.5 min-w-0 p-3.5 sm:p-4 h-full">
      <div className="min-w-0">
        <span className="clay-muted text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider block truncate" title={label}>
          {label}
        </span>
        <span className="clay-title text-xl sm:text-2xl font-bold leading-tight block whitespace-nowrap truncate mt-1">
          {value}
        </span>
      </div>
      {sub ? (
        <div className="min-w-0 mt-1">
          <ClayChip tone={tone} size="sm" className="max-w-full truncate text-[10px] sm:text-[11px] h-auto py-0.5 px-2">
            <span className="truncate block" title={sub}>{sub}</span>
          </ClayChip>
        </div>
      ) : (
        <span className="h-5" />
      )}
    </ClayCard>
  );
}

/** Horizontal ranked bar used by the leaderboard. */
function RankBar({
  rank,
  label,
  value,
  max,
  tone,
  locale,
  onClick,
}: {
  rank: number;
  label: string;
  value: number;
  max: number;
  tone: string;
  locale: Language;
  onClick?: () => void;
}) {
  const pct = max > 0 ? Math.max(2, (value / max) * 100) : 0;
  return (
    <button
      type="button"
      onClick={onClick}
      className="clay-focus group flex w-full items-center gap-3 rounded-[var(--clay-radius-sm)] px-1 py-1.5 text-left transition-colors hover:bg-white/40"
    >
      <span className="clay-muted w-5 shrink-0 text-right text-[11px] font-semibold tabular-nums">
        {rank}
      </span>
      <span className="w-28 shrink-0 truncate text-[13px] font-medium">{label}</span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100">
        <span
          className="block h-full rounded-full transition-[width] duration-500"
          style={{
            width: `${pct}%`,
            backgroundColor: tone,
          }}
        />
      </div>
      <span className="w-10 shrink-0 text-right text-[12px] font-semibold tabular-nums">
        {fmtScore(value, locale)}
      </span>
    </button>
  );
}

/** 12-week scan-activity calendar. */
function ActivityCalendar({
  activity,
  locale,
}: {
  activity: { date: string; count: number }[];
  locale: Language;
}) {
  const isSl = locale === 'sl';
  const counts = React.useMemo(() => {
    const m = new Map<string, number>();
    for (const a of activity) m.set(a.date, a.count);
    return m;
  }, [activity]);

  const weeks = 12;
  const days = weeks * 7;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Align the grid so the last column ends on today.
  const cells: { key: string; count: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    cells.push({ key, count: counts.get(key) ?? 0 });
  }

  const max = Math.max(1, ...cells.map((c) => c.count));

  return (
    <div className="flex flex-col gap-3">
      <ClayWell depth="sm" pad="sm" className="overflow-x-auto">
        <div className="grid grid-flow-col grid-rows-7 gap-1" style={{ minWidth: weeks * 18 }}>
          {cells.map((c) => {
            const intensity = c.count === 0 ? 0 : 0.25 + (c.count / max) * 0.75;
            return (
              <span
                key={c.key}
                title={`${fmtDate(c.key, locale)} — ${fmtNum(c.count, locale)} ${isSl ? 'skeniranj' : c.count === 1 ? 'scan' : 'scans'}`}
                className="h-3.5 w-3.5 rounded-[4px]"
                style={{
                  backgroundColor:
                    c.count === 0
                      ? 'rgba(16,24,40,0.06)'
                      : `rgba(10,132,255,${intensity.toFixed(2)})`,
                }}
              />
            );
          })}
        </div>
      </ClayWell>
      <div className="clay-muted flex items-center gap-2 text-[11px]">
        <span>{isSl ? 'manj' : 'less'}</span>
        {[0, 0.35, 0.6, 0.85, 1].map((v) => (
          <span
            key={v}
            className="h-3 w-3 rounded-[4px]"
            style={{
              backgroundColor:
                v === 0 ? 'rgba(16,24,40,0.06)' : `rgba(10,132,255,${v})`,
            }}
          />
        ))}
        <span>{isSl ? 'več' : 'more'}</span>
      </div>
    </div>
  );
}

// ─── CLIENT PORTFOLIO CARD ───

function ClientCard({
  client,
  locale,
  onSelect,
  onDelete,
}: {
  client: ClientSummary;
  locale: Language;
  onSelect: (id: string) => void;
  onDelete?: (client: ClientSummary) => void;
}) {
  const isSl = locale === 'sl';
  const isUnscanned = client.scanType === 'unscanned' || client.latestScore == null;
  const isTech = client.isTechnicalOnly;
  const tone = isUnscanned ? 'sky' : isTech ? 'peach' : gradeTone(client.grade);
  const dt = deltaTone(client.delta);
  const deltaToneName = dt === 'up' ? 'mint' : dt === 'down' ? 'peach' : 'neutral';

  return (
    <ClayCard
      interactive
      pad="md"
      className="flex flex-col gap-3"
      onClick={() => onSelect(client.companyId)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(client.companyId);
        }
      }}
    >
      {/* header */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <CompanyFavicon name={client.name} domain={client.domain} size={28} />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              {!isTech && client.rank > 0 && !isUnscanned && (
                <span className="font-mono text-[10px] font-semibold text-zinc-400 tabular-nums shrink-0">
                  #{client.rank}
                </span>
              )}
              <h3 className="clay-title truncate text-[15px] font-semibold leading-tight">{client.name}</h3>
            </div>
            <p className="clay-muted truncate text-[11.5px] font-mono mt-0.5">{client.domain || client.industry}</p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <ClayChip tone={isUnscanned ? 'neutral' : tone} size="sm">
            {isUnscanned
              ? isSl
                ? 'Novo'
                : 'New'
              : isTech
                ? `${isSl ? 'Tehnika' : 'Technical'} · ${client.grade}`
                : client.grade}
          </ClayChip>
          {onDelete && (
            <button
              type="button"
              aria-label={isSl ? `Odstrani ${client.name}` : `Remove ${client.name}`}
              title={isSl ? 'Odstrani spletno stran' : 'Remove site'}
              onClick={(e) => {
                e.stopPropagation();
                onDelete(client);
              }}
              onKeyDown={(e) => e.stopPropagation()}
              className="p-1.5 rounded-md text-zinc-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* score + trend visual (no empty gray troughs on 0-scan / 1-scan cards) */}
      <div className="flex-1 flex flex-col justify-between gap-3">
        {isUnscanned ? (
          <div className="rounded-lg border border-dashed border-zinc-200 bg-zinc-50/50 px-3 py-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[12px] font-semibold text-zinc-800">
                {isSl ? 'Pripravljeno za prvo revizijo' : 'Ready for first audit'}
              </div>
              <div className="text-[11px] clay-muted">
                {isSl ? 'Še brez meritev' : 'No audits yet'}
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-900 shrink-0">
              {isSl ? 'Začni' : 'Start'}
              <ArrowRight className="h-3 w-3" />
            </span>
          </div>
        ) : (
          <>
            <div className="flex items-end justify-between gap-3">
              <div className="flex items-baseline gap-1.5">
                <span className="clay-title text-[28px] font-bold leading-none tabular-nums tracking-tight">
                  {fmtScore(client.latestScore, locale)}
                </span>
                <span className="clay-muted text-[11px] font-medium">
                  {isTech ? (isSl ? 'Tehnična ocena' : 'Technical score') : 'GEO'}
                </span>
              </div>
              {isTech ? (
                <span className="text-[11px] clay-muted">
                  {isSl ? 'Samo tehnični pregled' : 'Technical check only'}
                </span>
              ) : (
                client.delta != null && (
                  <ClayChip tone={deltaToneName} size="sm">
                    {fmtDelta(client.delta, locale)}
                  </ClayChip>
                )
              )}
            </div>

            {client.history.length >= 2 ? (
              <div className="pt-1">
                <Sparkline values={client.history} />
              </div>
            ) : (
              <div className="space-y-1.5 py-1">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                  <div
                    className="h-full rounded-full bg-zinc-900/80"
                    style={{ width: `${Math.max(4, Math.min(100, client.latestScore ?? 0))}%` }}
                  />
                </div>
                <div className="text-[11px] clay-muted">
                  {isSl
                    ? 'Prva meritev · za trend izvedite še 1 revizijo'
                    : 'First measurement · run 1 more audit for trend'}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* footer */}
      <div className="clay-muted pt-2 border-t border-zinc-100 flex items-center justify-between text-[11px] tabular-nums">
        <span>
          {fmtNum(client.scanCount, locale)}{' '}
          {isSl
            ? isTech
              ? client.scanCount === 1
                ? 'tehnični pregled'
                : 'tehničnih pregledov'
              : client.scanCount === 1
                ? 'skeniranje'
                : client.scanCount === 2
                  ? 'skeniranji'
                  : 'skeniranj'
            : isTech
              ? client.scanCount === 1
                ? 'technical check'
                : 'technical checks'
              : client.scanCount === 1
                ? 'scan'
                : 'scans'}
        </span>
        <span>
          {client.lastScanAt
            ? fmtRelative(client.lastScanAt, locale)
            : isSl
              ? 'nikoli skenirano'
              : 'never scanned'}
        </span>
      </div>
    </ClayCard>
  );
}

// ─── MAIN ───

function formatFreeSlots(count: number, locale: Language): string {
  if (locale === 'sl') {
    if (count === 1) return '1 prosto mesto';
    if (count === 2) return '2 mesti na voljo';
    if (count === 3 || count === 4) return `${count} mesta na voljo`;
    return `${count} mest na voljo`;
  }
  return count === 1 ? '1 slot available' : `${count} slots available`;
}

function formatScanCount(count: number, locale: Language): string {
  if (locale === 'sl') {
    if (count === 1) return 'revizija';
    if (count === 2) return 'reviziji';
    if (count === 3 || count === 4) return 'revizije';
    return 'revizij';
  }
  return count === 1 ? 'audit' : 'audits';
}

type SortKey = 'score' | 'scans' | 'name' | 'trend';

const SORTS: { key: SortKey; en: string; sl: string }[] = [
  { key: 'score', en: 'By score', sl: 'Po oceni' },
  { key: 'scans', en: 'By scans', sl: 'Po skeniranjih' },
  { key: 'trend', en: 'By trend', sl: 'Po trendu' },
  { key: 'name', en: 'By name', sl: 'Po imenu' },
];

export type AgencyTab = 'agency_overview' | 'agency_clients' | 'agency_scans' | 'agency_logs' | 'agency_settings';

export interface AgencyDashboardProps {
  audits: (GEOScoreResult & Record<string, any>)[];
  companies: CompanyProfile[];
  tab?: AgencyTab;
  currentUser?: {
    id?: string;
    name?: string;
    email?: string;
    role?: 'admin' | 'member';
    plan?: 'individual' | 'pro' | 'agency';
    maxSites?: number;
    currentSpendUsd?: number;
    spendLimitUsd?: number;
    remainingUsd?: number;
    bonusBalanceUsd?: number;
    monthlyCredits?: number;
    usedCredits?: number;
    bonusCredits?: number;
    remainingCredits?: number;
    inviteCode?: string;
    subscriptionStatus?: string;
    hasActiveSubscription?: boolean;
    isTrial?: boolean;
    stripeCustomerId?: string | null;
    currentPeriodEnd?: string | null;
    createdAt?: string | null;
  } | null;
  isCopilotOpen?: boolean;
  agencySettings?: Partial<UserBranding>;
  onBrandingSaved?: (branding: UserBranding) => void;
  onSettingsSaved?: () => void;
  onAddNewSite?: () => void;
  onSelectCompany: (companyId: string) => void;
  onDeleteCompany?: (companyId: string) => Promise<void> | void;
  onOpenGa4Modal?: () => void;
  onOpenHistory?: () => void;
  onSelectAudit?: (audit: GEOScoreResult) => void;
}

export function AgencyDashboard({
  audits,
  companies,
  tab = 'agency_overview',
  currentUser,
  isCopilotOpen = false,
  agencySettings,
  onBrandingSaved,
  onSettingsSaved,
  onAddNewSite,
  onSelectCompany,
  onDeleteCompany,
  onOpenGa4Modal,
  onOpenHistory,
  onSelectAudit,
}: AgencyDashboardProps) {
  const { locale } = useI18n();
  const isSl = locale === 'sl';
  const [openingPortal, setOpeningPortal] = React.useState(false);
  const [exportingGdpr, setExportingGdpr] = React.useState(false);

  const isAdm = currentUser?.role === 'admin';
  const hasActiveSub = isAdm || currentUser?.hasActiveSubscription || currentUser?.subscriptionStatus === 'active';
  const isTrial = !isAdm && !hasActiveSub;
  const credits = getUserCredits(currentUser as any);
  const totalCredits = Math.max(credits.total, credits.remaining);
  const currentCredits = credits.remaining;
  const [topupLoading, setTopupLoading] = React.useState<string | null>(null);

  const accountCreatedDate = React.useMemo(() => {
    if (currentUser?.createdAt) {
      const d = new Date(currentUser.createdAt);
      if (!isNaN(d.getTime())) return d;
    }
    if (currentUser?.id?.startsWith('usr_')) {
      const parts = currentUser.id.split('_');
      const ms = Number(parts[1]);
      if (!isNaN(ms) && ms > 1500000000000) {
        const d = new Date(ms);
        if (!isNaN(d.getTime())) return d;
      }
    }
    return null;
  }, [currentUser?.createdAt, currentUser?.id]);

  const trialEndDate = React.useMemo(() => {
    if (!accountCreatedDate) return null;
    const end = new Date(accountCreatedDate);
    end.setMonth(end.getMonth() + 1);
    return end;
  }, [accountCreatedDate]);

  const formattedTrialEndDate = React.useMemo(() => {
    if (!trialEndDate) return null;
    return trialEndDate.toLocaleDateString('sl-SI', { day: 'numeric', month: 'long', year: 'numeric' });
  }, [trialEndDate]);

  // Distinguish active trial from canceled subscriptions and expired >30d trials
  // so Settings never shows expired or canceled accounts with green active-trial badges.
  const isCanceled = !isAdm && !hasActiveSub && currentUser?.subscriptionStatus === 'canceled';
  const isTrialExpired =
    !isAdm &&
    !hasActiveSub &&
    !isCanceled &&
    ((trialEndDate !== null && trialEndDate.getTime() < Date.now()) ||
      (typeof currentUser?.spendLimitUsd === 'number' && currentUser.spendLimitUsd <= 0));
  const isActiveTrial = isTrial && !isCanceled && !isTrialExpired;
  const isExpiredOrCanceled = isCanceled || isTrialExpired;

  const handleTopup = async (packId: string) => {
    setTopupLoading(packId);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packId }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        alert(data.error || 'Dokup kreditov trenutno ni mogoč.');
        setTopupLoading(null);
      }
    } catch {
      alert('Napaka pri povezavi s plačilnim sistemom.');
      setTopupLoading(null);
    }
  };

  const handleOpenBillingPortal = async () => {
    if (isTrial) {
      alert('Stripe portal za prenos računov in upravljanje plačilne kartice je na voljo po aktivaciji naročniškega paketa.');
      
      return;
    }
    setOpeningPortal(true);
    try {
      const res = await fetch('/api/settings', { method: 'POST' });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        alert(data.error || 'Za dostop do Stripe portala najprej aktivirajte naročniški paket.');
        
      }
    } catch {
      
    } finally {
      setOpeningPortal(false);
    }
  };

  const handleExportGdpr = async () => {
    setExportingGdpr(true);
    try {
      const res = await fetch('/api/logs');
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `geo-data-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      alert('Izvoz podatkov ni uspel. Poskusite znova.');
    } finally {
      setExportingGdpr(false);
    }
  };
  const [pendingDelete, setPendingDelete] = React.useState<ClientSummary | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [sort, setSort] = React.useState<SortKey>('score');
  const [query, setQuery] = React.useState('');

  const isAgency = isAdm || (!isExpiredOrCanceled && currentUser?.plan === 'agency');
  const maxSites = currentUser?.maxSites ?? (currentUser?.role === 'admin' ? 999 : getPlanLimits(currentUser?.plan).maxSites);
  const currentCount = companies.length;
  const remainingSlots = Math.max(0, maxSites - currentCount);
  const isLimitReached = maxSites < 900 && currentCount >= maxSites;

  const planLabel = isSl ? 'Lokalni BYOK' : 'Local BYOK';

  const overview = React.useMemo(
    () => buildAgencyOverview(audits, companies),
    [audits, companies],
  );

  const visibleClients = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? overview.clients.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.domain.toLowerCase().includes(q) ||
            c.industry.toLowerCase().includes(q),
        )
      : overview.clients;

    const sorted = [...filtered];
    switch (sort) {
      case 'scans':
        sorted.sort((a, b) => b.scanCount - a.scanCount);
        break;
      case 'name':
        sorted.sort((a, b) => a.name.localeCompare(b.name, 'sl'));
        break;
      case 'trend':
        sorted.sort((a, b) => (b.delta ?? -999) - (a.delta ?? -999));
        break;
      default:
        sorted.sort((a, b) => {
          if (a.latestScore == null && b.latestScore == null) return 0;
          if (a.latestScore == null) return 1;
          if (b.latestScore == null) return -1;
          if (!a.isTechnicalOnly && b.isTechnicalOnly) return -1;
          if (a.isTechnicalOnly && !b.isTechnicalOnly) return 1;
          return (b.latestScore ?? -1) - (a.latestScore ?? -1);
        });
    }
    return sorted;
  }, [overview.clients, query, sort]);

  const visibleScans = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return audits;
    return audits.filter(
      (a) =>
        a.brandName?.toLowerCase().includes(q) ||
        a.url?.toLowerCase().includes(q) ||
        a.companyId?.toLowerCase().includes(q) ||
        a.queries?.some((qu: { query: string }) => qu.query.toLowerCase().includes(q))
    );
  }, [audits, query]);

  const { kpis, leaderboard, gradeDistribution, attention } = overview;
  const maxLeader = leaderboard.length ? leaderboard[0].score : 100;
  const maxGrade = Math.max(1, ...gradeDistribution.map((g) => g.count));

  // Compute real total tracked API spend across audits (self-hosted BYOK).
  const totalTrackedSpendUsd = React.useMemo(
    () =>
      audits.reduce((sum, a) => {
        const s = a.spendTracking?.totalCostUsd;
        return sum + (typeof s === 'number' && Number.isFinite(s) ? s : 0);
      }, 0),
    [audits]
  );

  const totalApiCalls = React.useMemo(
    () =>
      audits.reduce((sum, a) => {
        const b = a.spendTracking?.breakdown;
        if (!Array.isArray(b)) return sum;
        return sum + b.reduce((acc, item) => acc + (Number(item?.queriesCount) || 0), 0);
      }, 0),
    [audits]
  );

  const trackedSpendSub =
    totalApiCalls > 0
      ? isSl
        ? `${fmtNum(totalApiCalls, locale)} klicev · BYOK lokalno`
        : `${fmtNum(totalApiCalls, locale)} calls · BYOK local`
      : isSl
        ? `${fmtNum(kpis.totalScans, locale)} revizij · BYOK lokalno`
        : `${fmtNum(kpis.totalScans, locale)} audits · BYOK local`;

  const GRADE_TONE: Record<Grade, string> = {
    A: 'var(--clay-mint)',
    B: 'var(--clay-sky)',
    C: 'var(--clay-butter)',
    D: 'var(--clay-peach)',
    F: 'var(--clay-peach)',
  };

  return (
    <div className="flex flex-col gap-6">
      {/* ── HEADER ── */}
      {tab === 'agency_logs' ? (
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="clay-title text-2xl font-semibold">
                {isSl ? 'Analitika in dnevniki' : 'Analytics & Logs'}
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 text-zinc-700 border border-zinc-200 font-mono">
                {isSl ? 'Baza v živo' : 'Live DB'}
              </span>
            </div>
            <p className="clay-muted mt-1 text-[13px]">
              {isSl
                ? 'Dejanski stroški API klicev, latenca, poraba žetonov, napake, monitoring in sistemski dogodki.'
                : 'Real API call cost, latency, token usage, failure rates, monitoring runs, and system events.'}
            </p>
          </div>
        </div>
      ) : tab === 'agency_settings' ? (
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="clay-title text-2xl font-semibold">
                {isSl ? 'Nastavitve' : 'Settings'}
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 text-zinc-700 border border-zinc-200 font-mono">
                {isSl ? 'BYOK · Lokalno' : 'BYOK · Local'}
              </span>
            </div>
            <p className="clay-muted mt-1 text-[13px]">
              {isSl
                ? 'Upravljajte API ključe ponudnikov, privzeti model sodnika, poizvedbe po meri in white-label PDF.'
                : 'Manage provider API keys, default judge model, custom prompts, and white-label PDF branding.'}
            </p>
          </div>
        </div>
      ) : tab === 'agency_scans' ? (
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="clay-title text-2xl font-semibold">
                {isSl
                  ? isAgency
                    ? 'Zgodovina vseh skeniranj'
                    : 'Zgodovina skeniranj'
                  : isAgency
                    ? 'All Scans History'
                    : 'Scan History'}
              </h1>
              <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600 border border-zinc-200">
                {`${audits.length} ${formatScanCount(audits.length, locale)}`}
              </span>
            </div>
            <p className="clay-muted mt-1 text-[13px]">
              {isSl
                ? isAgency
                  ? 'Kronološki dnevnik vseh revizij in GEO ocen.'
                  : 'Kronološki arhiv preteklih revizij in primerjav vidnosti.'
                : isAgency
                  ? 'Chronological log of all client audits and GEO scores.'
                  : 'Chronological archive of past audits and visibility comparisons.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {audits.length > 0 && (
              <ClayButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  const csv = exportScanHistoryToCsv(
                    audits,
                    isAgency ? 'All agency clients' : 'My sites'
                  );
                  downloadCsvFile(isAgency ? 'geo-all-scans' : 'geo-scan-history', csv);
                }}
                title={
                  isSl
                    ? 'Izvozi vsa skeniranja v CSV za Excel ali PowerBI'
                    : 'Export all scans to CSV for Excel or PowerBI'
                }
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                {isSl ? 'Izvozi CSV' : 'Export CSV'}
              </ClayButton>
            )}
            <div className="flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200/90 bg-white px-2.5">
              <Search className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
              <input
                maxLength={100}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isSl ? 'Iskanje revizij…' : 'Search audits…'}
                className="w-40 bg-transparent text-[12.5px] text-zinc-900 outline-none placeholder:text-zinc-400"
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="clay-title text-2xl font-semibold">
                {isSl
                  ? isAgency
                    ? tab === 'agency_clients'
                      ? 'Spletna mesta'
                      : 'Nadzorna plošča'
                    : 'Moja spletna mesta'
                  : isAgency
                    ? tab === 'agency_clients'
                      ? 'Clients & Sites'
                      : 'Agency Dashboard'
                    : 'My Sites'}
              </h1>
              {!isAgency && (
                <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600 border border-zinc-200">
                  {`${planLabel} (${currentCount} / ${maxSites >= 999 ? '∞' : maxSites} ${isSl ? 'mest' : 'sites'})`}
                </span>
              )}
            </div>
            <p className="clay-muted mt-1 text-[13px]">
              {isSl
                ? tab === 'agency_clients'
                  ? 'Pregled in upravljanje profilov vaših spletnih mest.'
                  : 'Pregled vseh spletnih mest, revizij in ocen vidnosti v AI iskalnikih.'
                : tab === 'agency_clients'
                  ? 'Overview and management of your tracked site profiles.'
                  : 'Overview of all sites, audits, and AI visibility scores.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onAddNewSite && (
              <ClayButton
                variant={isLimitReached ? 'ghost' : 'primary'}
                size="sm"
                onClick={onAddNewSite}
                title={
                  isLimitReached
                    ? isSl
                      ? 'Dosežena omejitev mest'
                      : 'Site limit reached'
                    : isSl
                      ? 'Dodaj novo spletno mesto'
                      : 'Add new site'
                }
              >
                <Plus className="h-4 w-4" />
                {isSl ? 'Dodaj stran' : 'Add site'}
              </ClayButton>
            )}
            {audits.length > 0 && (
              <ClayButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  const csv = exportScanHistoryToCsv(
                    audits,
                    isAgency ? 'All agency clients' : 'My sites'
                  );
                  downloadCsvFile(isAgency ? 'geo-all-scans' : 'geo-my-sites', csv);
                }}
                title={
                  isSl
                    ? 'Izvozi vsa skeniranja v CSV za Excel ali PowerBI'
                    : 'Export all scans to CSV for Excel or PowerBI'
                }
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                {isSl ? 'Izvozi CSV' : 'Export CSV'}
              </ClayButton>
            )}
            <div className="flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200/90 bg-white px-2.5">
              <Search className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
              <input
                maxLength={100}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isSl ? 'Iskanje spletnih mest…' : 'Search sites…'}
                className="w-40 bg-transparent text-[12.5px] text-zinc-900 outline-none placeholder:text-zinc-400"
              />
            </div>
          </div>
        </div>
      )}

      {/* ── ONBOARDING HERO (WHEN 0 SITES / CLIENTS) ── */}
      {companies.length === 0 && (tab === 'agency_overview' || tab === 'agency_clients') && (
        <div className="rounded-xl border border-zinc-200/90 bg-white p-8 sm:p-10 text-center flex flex-col items-center justify-center gap-6 my-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-100 text-zinc-700 border border-zinc-200">
            <Globe className="h-6 w-6" />
          </div>
          <div className="max-w-xl space-y-2">
            <h2 className="clay-title text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900">
              {isSl ? 'Dobrodošli v GEO-open' : 'Welcome to GEO-open'}
            </h2>
            <p className="clay-muted text-sm sm:text-base leading-relaxed">
              {isSl
                ? 'Dodajte svojo prvo spletno stran za spremljanje AI vidnosti, tekmecev, tehnične pripravljenosti in poročil.'
                : 'Add your first site to track AI search visibility, competitors, technical GEO readiness, and reports.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl w-full text-left my-2">
            <div className="bg-white/90 backdrop-blur-xs p-4 rounded-xl border border-zinc-200/80 shadow-2xs space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-zinc-900">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold">1</span>
                {isSl ? 'Dodajte spletno stran' : 'Add a site'}
              </div>
              <p className="text-xs text-zinc-500 leading-relaxed">
                {isSl
                  ? 'Vnesite domeno vaše spletne strani. Sistem samodejno prepozna blagovno znamko in panogo.'
                  : 'Enter your website domain. The system automatically detects the brand name and industry.'}
              </p>
            </div>

            <div className="bg-white/90 backdrop-blur-xs p-4 rounded-xl border border-zinc-200/80 shadow-2xs space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-zinc-900">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-100 text-sky-700 text-[11px] font-bold">2</span>
                {isSl ? 'Zaženite GEO revizijo' : 'Run a GEO audit'}
              </div>
              <p className="text-xs text-zinc-500 leading-relaxed">
                {isSl
                  ? 'Skenirajte vidnost, citirane vire in odgovore modelov glede vaših produktov in konkurence.'
                  : 'Scan visibility, cited sources, and model responses for your brand and competitors.'}
              </p>
            </div>

            <div className="bg-white/90 backdrop-blur-xs p-4 rounded-xl border border-zinc-200/80 shadow-2xs space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-zinc-900">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-violet-100 text-violet-700 text-[11px] font-bold">3</span>
                {isSl ? 'Optimizirajte vsebino' : 'Optimize content'}
              </div>
              <p className="text-xs text-zinc-500 leading-relaxed">
                {isSl
                  ? 'Uporabite akcijska priporočila za robote, strukturirane podatke in vire za večjo AI vidnost.'
                  : 'Apply actionable recommendations for bots, structured data, and sources to improve AI visibility.'}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            {onAddNewSite && (
              <ClayButton variant="primary" size="lg" onClick={onAddNewSite} className="px-6 py-3 text-sm font-semibold shadow-md">
                <Plus className="h-5 w-5 mr-1" />
                {isSl ? 'Dodaj prvo spletno stran' : 'Add first site'}
              </ClayButton>
            )}
          </div>
        </div>
      )}

      {companies.length > 0 && (
        <>
          {/* ── ROW 1: UNIFIED ARCHITECTURAL KPI STRIP ── */}
          {(tab === 'agency_overview' || tab === 'agency_scans') && (
            <div className={`rounded-xl border border-zinc-200/90 bg-white overflow-hidden grid grid-cols-2 sm:grid-cols-3 ${isCopilotOpen ? '2xl:grid-cols-6' : 'xl:grid-cols-6'} divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80`}>
              <div className="px-4 py-3.5 flex flex-col justify-between min-w-0">
                <span className="text-[11px] font-medium text-zinc-500 truncate">
                  {isSl ? 'Spletna mesta' : 'Sites'}
                </span>
                <span className="clay-title text-2xl font-bold tabular-nums mt-1">
                  {isAgency ? fmtNum(kpis.clients, locale) : `${fmtNum(currentCount, locale)} / ${maxSites >= 999 ? '∞' : maxSites}`}
                </span>
                <span className="text-[11px] text-zinc-400 truncate mt-0.5">
                  {!isAgency
                    ? remainingSlots > 0
                      ? formatFreeSlots(remainingSlots, locale)
                      : isSl
                        ? 'Zasedena vsa mesta'
                        : 'All slots used'
                    : isSl
                      ? `${companies.length - kpis.unscannedClients} skeniranih`
                      : `${companies.length - kpis.unscannedClients} audited`}
                </span>
              </div>
              <div className="px-4 py-3.5 flex flex-col justify-between min-w-0">
                <span className="text-[11px] font-medium text-zinc-500 truncate">
                  {isSl ? 'Skupaj skeniranj' : 'Total scans'}
                </span>
                <span className="clay-title text-2xl font-bold tabular-nums mt-1">
                  {fmtNum(kpis.totalScans, locale)}
                </span>
                <span className="text-[11px] text-zinc-400 truncate mt-0.5">
                  {isSl ? 'vseh revizij' : 'total audits'}
                </span>
              </div>
              <div className="px-4 py-3.5 flex flex-col justify-between min-w-0">
                <span className="text-[11px] font-medium text-zinc-500 truncate">
                  {isSl ? 'Povprečna ocena' : 'Avg score'}
                </span>
                <span className="clay-title text-2xl font-bold tabular-nums mt-1">
                  {fmtScore(kpis.avgScore, locale)}
                </span>
                <span className="text-[11px] text-zinc-400 truncate mt-0.5">
                  {isSl ? 'od 100' : 'out of 100'}
                </span>
              </div>
              <div className="px-4 py-3.5 flex flex-col justify-between min-w-0">
                <span className="text-[11px] font-medium text-zinc-500 truncate">
                  {isSl ? 'Najboljša stran' : 'Top site'}
                </span>
                <span className="clay-title text-2xl font-bold tabular-nums mt-1">
                  {kpis.topPerformer ? fmtScore(kpis.topPerformer.score, locale) : '—'}
                </span>
                <span className="text-[11px] text-zinc-500 truncate mt-0.5">
                  {kpis.topPerformer?.name || (isSl ? 'še brez podatkov' : 'no data yet')}
                </span>
              </div>
              <div className="px-4 py-3.5 flex flex-col justify-between min-w-0">
                <span className="text-[11px] font-medium text-zinc-500 truncate">
                  {isSl ? 'Sledeni stroški' : 'Tracked Spend'}
                </span>
                <span className="clay-title text-2xl font-bold tabular-nums mt-1">
                  {fmtUsd(totalTrackedSpendUsd, locale)}
                </span>
                <span className="text-[11px] text-zinc-400 truncate mt-0.5">
                  {trackedSpendSub}
                </span>
              </div>
              <div className="px-4 py-3.5 flex flex-col justify-between min-w-0">
                <span className="text-[11px] font-medium text-zinc-500 truncate">
                  {isSl ? 'Skeniranj ta teden' : 'Scans this week'}
                </span>
                <span className="clay-title text-2xl font-bold tabular-nums mt-1">
                  {fmtNum(kpis.scansThisWeek, locale)}
                </span>
                <span className="text-[11px] text-zinc-400 truncate mt-0.5">
                  {kpis.unscannedClients > 0
                    ? isSl
                      ? `${kpis.unscannedClients} še brez revizije`
                      : `${kpis.unscannedClients} not yet scanned`
                    : isSl
                      ? 'zadnjih 7 dni'
                      : 'last 7 days'}
                </span>
              </div>
            </div>
          )}

      {/* ── ROW 2: CLIENT / SITES PORTFOLIO ── */}
      {(tab === 'agency_overview' || tab === 'agency_clients') && (
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="clay-title text-[15px] font-semibold">
              {isSl
                ? `Spletna mesta (${fmtNum(visibleClients.length, locale)})`
                : `Sites (${fmtNum(visibleClients.length, locale)})`}
            </h2>
            {!isAgency && (
              <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                remainingSlots > 0
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border border-amber-200'
              }`}>
                {remainingSlots > 0
                  ? formatFreeSlots(remainingSlots, locale)
                  : isSl
                    ? `Omejitev dosežena (${currentCount} / ${maxSites})`
                    : `Limit reached (${currentCount} / ${maxSites})`}
              </span>
            )}
          </div>
          <div className="inline-flex flex-wrap items-center gap-0.5 rounded-xl bg-zinc-100/90 p-0.5 border border-zinc-200/70">
            {SORTS.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setSort(s.key)}
                className={[
                  'clay-focus rounded-[9px] px-3 py-1 text-[12px] font-medium transition-all cursor-pointer',
                  sort === s.key
                    ? 'bg-white text-zinc-950 font-semibold shadow-2xs border border-zinc-200/80'
                    : 'clay-muted hover:text-[var(--clay-ink)] border border-transparent',
                ].join(' ')}
              >
                {isSl ? s.sl : s.en}
              </button>
            ))}
          </div>
        </div>

        {visibleClients.length === 0 ? (
          <ClayCard variant="sunken" pad="lg" className="text-center py-10">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400">
              <Globe className="h-6 w-6" />
            </div>
            <p className="clay-muted mt-3 text-[14px] font-medium">
              {query
                ? isSl
                  ? 'Ni zadetkov za vaše iskanje.'
                  : 'No matching sites found.'
                : isSl
                  ? 'Ni še dodanih spletnih mest.'
                  : 'No sites added yet.'}
            </p>
            <p className="clay-muted mt-1 text-[12px] max-w-sm mx-auto">
              {isSl
                ? 'Dodajte svojo prvo spletno stran in začnite meriti njeno prepoznavnost v AI iskalnikih.'
                : 'Add your first site to start tracking its visibility in AI search engines.'}
            </p>
            {!query && onAddNewSite && (
              <div className="mt-4">
                <ClayButton variant="primary" size="sm" onClick={onAddNewSite}>
                  <Plus className="h-4 w-4" />
                  {isSl ? 'Dodaj prvo spletno stran' : 'Add first site'}
                </ClayButton>
              </div>
            )}
          </ClayCard>
        ) : (() => {
          const scoredClients = visibleClients.filter((c) => c.scanType !== 'unscanned' && c.latestScore != null);
          const unscannedClients = visibleClients.filter((c) => c.scanType === 'unscanned' || c.latestScore == null);
          return (
            <div className="space-y-6">
              {scoredClients.length > 0 && (
                <div className={`grid grid-cols-1 md:grid-cols-2 ${isCopilotOpen ? '2xl:grid-cols-3' : 'xl:grid-cols-3'} gap-4`}>
                  {scoredClients.map((c) => (
                    <ClientCard
                      key={c.companyId}
                      client={c}
                      locale={locale}
                      onSelect={onSelectCompany}
                      onDelete={onDeleteCompany ? setPendingDelete : undefined}
                    />
                  ))}
                </div>
              )}

              {(unscannedClients.length > 0 || (!query && (onAddNewSite || isLimitReached))) && (
                <div className="rounded-xl border border-zinc-200/90 bg-white overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-zinc-100 bg-zinc-50/60">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      {unscannedClients.length > 0
                        ? isSl
                          ? `Pripravljeno za prvo revizijo (${unscannedClients.length})`
                          : `Ready for first audit (${unscannedClients.length})`
                        : isSl
                          ? 'Dodajanje spletne strani'
                          : 'Add a site'}
                    </span>
                    <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                      {currentCount} / {maxSites >= 999 ? '∞' : maxSites} {isSl ? 'mest' : 'sites'}
                    </span>
                  </div>

                  <div className="divide-y divide-zinc-100">
                    {unscannedClients.map((c) => (
                      <div
                        key={c.companyId}
                        role="button"
                        tabIndex={0}
                        onClick={() => onSelectCompany(c.companyId)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectCompany(c.companyId);
                          }
                        }}
                        className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-zinc-50/80 transition-colors cursor-pointer group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <CompanyFavicon name={c.name} domain={c.domain} size={24} />
                          <div className="min-w-0">
                            <div className="text-[13.5px] font-semibold text-zinc-950 truncate">
                              {c.name}
                            </div>
                            <div className="text-[11.5px] text-zinc-500 font-mono truncate">
                              {c.domain || c.industry}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="hidden sm:inline text-[11px] text-zinc-400">
                            {isSl ? 'Še brez meritev' : 'No audits yet'}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-zinc-900 group-hover:translate-x-0.5 transition-transform">
                            {isSl ? 'Zaženi revizijo' : 'Run audit'}
                            <ArrowRight className="h-3.5 w-3.5 text-zinc-500" />
                          </span>
                          {onDeleteCompany && (
                            <button
                              type="button"
                              aria-label={isSl ? `Odstrani ${c.name}` : `Remove ${c.name}`}
                              title={isSl ? 'Odstrani spletno stran' : 'Remove site'}
                              onClick={(e) => {
                                e.stopPropagation();
                                setPendingDelete(c);
                              }}
                              onKeyDown={(e) => e.stopPropagation()}
                              className="p-1.5 rounded-md text-zinc-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}

                    {!query && (
                      !isLimitReached && onAddNewSite ? (
                        <button
                          type="button"
                          onClick={onAddNewSite}
                          className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-zinc-50/80 transition-colors cursor-pointer group"
                        >
                          <div className="flex items-center gap-3">
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-dashed border-zinc-300 text-zinc-600 group-hover:border-zinc-950 group-hover:bg-zinc-950 group-hover:text-white transition-colors">
                              <Plus className="h-3.5 w-3.5" />
                            </span>
                            <span className="text-[13px] font-semibold text-zinc-800">
                              {isSl ? 'Dodaj novo spletno stran' : 'Add new site'}
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[12px] font-medium text-zinc-500 group-hover:text-zinc-900">
                            {isSl ? 'Odpri čarovnika' : 'Open site wizard'}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </span>
                        </button>
                      ) : isLimitReached ? (
                        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-amber-50/40">
                          <div className="flex items-center gap-2.5 text-xs text-amber-900">
                            <Lock className="h-4 w-4 text-amber-700 shrink-0" />
                            <span>
                              {isSl
                                ? `Dosegli ste omejitev mest (${currentCount} / ${maxSites}).`
                                : `Site limit reached (${currentCount} / ${maxSites}).`}
                            </span>
                          </div>
                        </div>
                      ) : null
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </section>
      )}

      {/* ── ROW: ALL SCANS LIST (FOR AGENCY_SCANS TAB) ── */}
      {tab === 'agency_scans' && (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="clay-title text-[15px] font-semibold">
                {isSl
                  ? `Arhiv vseh skeniranj (${fmtNum(visibleScans.length, locale)})`
                  : `All Scans Archive (${fmtNum(visibleScans.length, locale)})`}
              </h2>
              <p className="clay-muted text-[12px]">
                {query
                  ? isSl
                    ? `Zadetki za iskanje "${query}"`
                    : `Results for "${query}"`
                  : isSl
                    ? 'Kronološki seznam vseh izvedenih revizij z ocenami in podrobnostmi'
                    : 'Chronological list of all completed audits with scores and details'}
              </p>
            </div>
            {visibleScans.length > 0 && (
              <span className="text-[11px] font-medium text-zinc-500">
                {isSl ? 'Kliknite na revizijo za podroben vpogled' : 'Click an audit for detailed breakdown'}
              </span>
            )}
          </div>

          {visibleScans.length === 0 ? (
            <ClayCard variant="sunken" pad="lg" className="text-center py-10">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400">
                <History className="h-6 w-6" />
              </div>
              <p className="clay-muted mt-3 text-[14px] font-medium">
                {query
                  ? isSl
                    ? 'Ni zadetkov za vaše iskanje.'
                    : 'No matching audits found.'
                  : isSl
                    ? 'Ni še zabeleženih revizij.'
                    : 'No audits recorded yet.'}
              </p>
              <p className="clay-muted mt-1 text-[12px] max-w-sm mx-auto">
                {isSl
                  ? 'Ko boste zagnali revizijo spletnega mesta, se bo poročilo samodejno arhiviralo tukaj.'
                  : 'Once you run a site audit, the report will be archived here automatically.'}
              </p>
            </ClayCard>
          ) : (
            <div className="rounded-xl border border-zinc-200/90 bg-white divide-y divide-zinc-100 overflow-hidden">
              {visibleScans.map((scan) => {
                const score = Math.round(scan.geoScore ?? (scan as any).overallScore ?? 0);
                const grade = gradeFromScoreLocal(score);
                const rawTs = scan.createdAt || scan.timestamp;
                const dateStr = rawTs
                  ? new Date(rawTs).toLocaleDateString(intlLocale(locale), {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : '—';
                return (
                  <div
                    key={scan.id}
                    role={onSelectAudit ? 'button' : undefined}
                    tabIndex={onSelectAudit ? 0 : undefined}
                    onClick={() => onSelectAudit?.(scan)}
                    onKeyDown={(e) => {
                      if (onSelectAudit && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        onSelectAudit(scan);
                      }
                    }}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-zinc-50/80 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CompanyFavicon name={scan.brandName || scan.url} domain={scan.targetUrl || scan.url} size={26} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-zinc-950 text-[13.5px] truncate">
                            {scan.brandName || scan.url}
                          </span>
                          <span className="inline-flex h-5 items-center rounded bg-zinc-950 px-1.5 text-[10px] font-mono font-bold text-white">
                            {grade}
                          </span>
                          <span className="text-[11.5px] font-mono font-semibold text-zinc-700 tabular-nums">
                            {score} / 100
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11.5px] text-zinc-500 font-mono">
                          <span>{dateStr}</span>
                          <span>·</span>
                          <span className="truncate max-w-xs">{scan.targetUrl || scan.url}</span>
                          {scan.queries && (
                            <>
                              <span>·</span>
                              <span>
                                {scan.queries.length} {isSl ? 'vprašanj' : 'queries'}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {scan.engineScores && (
                        <div className="hidden lg:flex items-center gap-1.5 text-[11px] font-mono text-zinc-600">
                          {Object.entries(scan.engineScores).map(([eng, s]) => (
                            <span key={eng} className="px-2 py-0.5 rounded bg-zinc-50 border border-zinc-200/80 tabular-nums">
                              {fmtEngine(eng)}: {Math.round(Number(s))}%
                            </span>
                          ))}
                        </div>
                      )}
                      <span className="text-xs font-semibold text-zinc-900 px-2.5 py-1 rounded-lg border border-zinc-200/90 bg-white hover:bg-zinc-50">
                        {isSl ? 'Odpri revizijo →' : 'Open audit →'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ── ROW 3: LEADERBOARD + ACTIVITY ── */}
      {(tab === 'agency_overview' || tab === 'agency_scans') && (
      <div className={`grid grid-cols-1 ${isCopilotOpen ? '2xl:grid-cols-2' : 'lg:grid-cols-2'} gap-4`}>
        <ClayCard pad="md" className="flex flex-col gap-3">
          <h2 className="clay-title text-[15px] font-semibold">
            {isSl ? 'Lestvica spletnih mest' : 'Site Leaderboard'}
          </h2>
          {leaderboard.length === 0 ? (
            <p className="clay-muted text-[13px]">
              {isSl ? 'Ni še ocenjenih spletnih mest.' : 'No scored sites yet.'}
            </p>
          ) : (
            <div className="flex flex-col gap-0.5">
              {leaderboard.slice(0, 10).map((c, i) => (
                <RankBar
                  key={c.companyId}
                  rank={i + 1}
                  label={c.name}
                  value={c.score}
                  max={maxLeader}
                  tone={GRADE_TONE[gradeFromScoreLocal(c.score)]}
                  locale={locale}
                  onClick={() => onSelectCompany(c.companyId)}
                />
              ))}
            </div>
          )}
        </ClayCard>

        <ClayCard pad="md" className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="clay-title text-[15px] font-semibold">
              {isSl ? 'Aktivnost skeniranj' : 'Scan Activity'}
            </h2>
            <span className="clay-muted text-[11px]">
              {isSl ? 'zadnjih 12 tednov' : 'last 12 weeks'}
            </span>
          </div>
          <ActivityCalendar activity={overview.activity} locale={locale} />
        </ClayCard>
      </div>
      )}

      {/* ── ROW 4: GRADE DISTRIBUTION + ATTENTION ── */}
      {(tab === 'agency_overview' || tab === 'agency_clients') && (
      <div className={`grid grid-cols-1 ${isCopilotOpen ? '2xl:grid-cols-2' : 'lg:grid-cols-2'} gap-4`}>
        <ClayCard pad="md" className="flex flex-col gap-3">
          <h2 className="clay-title text-[15px] font-semibold">
            {isSl ? 'Porazdelitev ocen' : 'Grade Distribution'}
          </h2>
          <div className="flex flex-col gap-2">
            {gradeDistribution.map((g) => (
              <div key={g.grade} className="flex items-center gap-3">
                <span className="clay-title w-4 text-[13px] font-semibold">{g.grade}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100">
                  <span
                    className="block h-full rounded-full transition-[width] duration-500"
                    style={{
                      width: `${(g.count / maxGrade) * 100}%`,
                      backgroundColor: GRADE_TONE[g.grade],
                    }}
                  />
                </div>
                <span className="clay-muted w-8 text-right text-[12px] tabular-nums">
                  {fmtNum(g.count, locale)}
                </span>
              </div>
            ))}
          </div>
        </ClayCard>

        <ClayCard pad="md" className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="clay-title text-[15px] font-semibold">
              {isSl ? 'Potrebuje pozornost' : 'Needs Attention'}
            </h2>
            <ClayChip tone={attention.length ? 'rose' : 'mint'} size="sm">
              {fmtNum(attention.length, locale)}
            </ClayChip>
          </div>
          {attention.length === 0 ? (
            <p className="clay-muted text-[13px]">
              {isSl ? 'Vsa spletna mesta so v redu. 🎉' : 'All sites are looking healthy. 🎉'}
            </p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {attention.slice(0, 8).map((a) => (
                <button
                  key={a.companyId + a.reason}
                  type="button"
                  onClick={() => onSelectCompany(a.companyId)}
                  className="clay-focus flex items-center justify-between gap-3 rounded-[var(--clay-radius-sm)] px-2 py-1.5 text-left transition-colors hover:bg-white/40"
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          a.severity === 'high' ? 'var(--clay-peach)' : 'var(--clay-butter)',
                      }}
                    />
                    <span className="text-[13px] font-medium">{a.name}</span>
                  </span>
                  <span className="clay-muted text-[11px]">{a.reason}</span>
                </button>
              ))}
            </div>
          )}
        </ClayCard>
      </div>
      )}
        </>
      )}

      {/* ── ANALYTICS & LOGS TAB ── */}
      {tab === 'agency_logs' && (
        <div className="flex flex-col gap-6 w-full">
          <AnalyticsLogsPanel />
        </div>
      )}

      {/* ── SETTINGS TAB (LOCAL BYOK SETTINGS) ── */}
      {tab === 'agency_settings' && (
        <div className="flex flex-col gap-6 w-full">
          <LocalSettingsPanel
            currentUser={currentUser}
            agencySettings={agencySettings}
            auditCount={audits.length}
            onOpenHistory={onOpenHistory}
            onOpenGa4Modal={onOpenGa4Modal}
            onBrandingSaved={onBrandingSaved}
            onSettingsSaved={onSettingsSaved}
          />
        </div>
      )}

      {pendingDelete && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => !deleting && setPendingDelete(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[17px] font-semibold text-zinc-900">
              {isSl ? `Odstrani ${pendingDelete.name}?` : `Remove ${pendingDelete.name}?`}
            </h3>
            <p className="mt-2 text-[14px] leading-relaxed text-zinc-600">
              {isSl
                ? `Izbrisali se bodo profil spletnega mesta, vsa njegova skeniranja (${fmtNum(pendingDelete.scanCount, locale)}) in zgodovina poizvedb. Tega ni mogoče razveljaviti.`
                : `This will permanently delete the site profile, all ${fmtNum(pendingDelete.scanCount, locale)} scan(s), and query history. This action cannot be undone.`}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="rounded-lg px-4 py-2 text-[14px] font-medium text-zinc-700 hover:bg-zinc-100 cursor-pointer"
              >
                {isSl ? 'Prekliči' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={async () => {
                  setDeleting(true);
                  try {
                    await onDeleteCompany?.(pendingDelete.companyId);
                  } finally {
                    setDeleting(false);
                    setPendingDelete(null);
                  }
                }}
                className="rounded-lg bg-rose-600 px-4 py-2 text-[14px] font-semibold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
              >
                {deleting ? (isSl ? 'Brišem…' : 'Deleting…') : isSl ? 'Izbriši vse' : 'Delete all'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Local grade lookup so we don't re-import for one call. */
function gradeFromScoreLocal(score: number): Grade {
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 55) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}
