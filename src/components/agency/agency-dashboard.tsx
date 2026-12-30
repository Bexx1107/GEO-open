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
  formatNumber,
  formatScore,
  formatDelta,
  formatCurrency,
  formatPercent,
  formatRelative,
  formatDate,
  gradeTone,
  deltaTone,
  type Grade,
} from '@/lib/analytics/format';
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
  onClick,
}: {
  rank: number;
  label: string;
  value: number;
  max: number;
  tone: string;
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
        {formatScore(value)}
      </span>
    </button>
  );
}

/** 12-week scan-activity calendar. */
function ActivityCalendar({ activity }: { activity: { date: string; count: number }[] }) {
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
                title={`${formatDate(c.key)} — ${formatNumber(c.count)} skeniranj`}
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
        <span>manj</span>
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
        <span>več</span>
      </div>
    </div>
  );
}

// ─── CLIENT PORTFOLIO CARD ───

function ClientCard({
  client,
  onSelect,
  onDelete,
}: {
  client: ClientSummary;
  onSelect: (id: string) => void;
  onDelete?: (client: ClientSummary) => void;
}) {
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
            {isUnscanned ? 'Novo' : isTech ? `Tehnika · ${client.grade}` : client.grade}
          </ClayChip>
          {onDelete && (
            <button
              type="button"
              aria-label={`Odstrani ${client.name}`}
              title="Odstrani spletno mesto"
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
              <div className="text-[12px] font-semibold text-zinc-800">Pripravljeno za analizo</div>
              <div className="text-[11px] clay-muted">Brez opravljenih meritev</div>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-900 shrink-0">
              Začni
              <ArrowRight className="h-3 w-3" />
            </span>
          </div>
        ) : (
          <>
            <div className="flex items-end justify-between gap-3">
              <div className="flex items-baseline gap-1.5">
                <span className="clay-title text-[28px] font-bold leading-none tabular-nums tracking-tight">
                  {formatScore(client.latestScore)}
                </span>
                <span className="clay-muted text-[11px] font-medium">
                  {isTech ? 'Tehnična ocena' : 'GEO'}
                </span>
              </div>
              {isTech ? (
                <span className="text-[11px] clay-muted">Samo tehnični pregled</span>
              ) : (
                client.delta != null && (
                  <ClayChip tone={deltaToneName} size="sm">
                    {formatDelta(client.delta)}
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
                  Prva meritev · za trend izvedite še 1 analizo
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* footer */}
      <div className="clay-muted pt-2 border-t border-zinc-100 flex items-center justify-between text-[11px] tabular-nums">
        <span>
          {formatNumber(client.scanCount)}{' '}
          {isTech
            ? (client.scanCount === 1 ? 'tehnični pregled' : 'tehničnih pregledov')
            : (client.scanCount === 1 ? 'skeniranje' : client.scanCount === 2 ? 'skeniranji' : 'skeniranj')}
        </span>
        <span>{client.lastScanAt ? formatRelative(client.lastScanAt) : 'nikoli skenirano'}</span>
      </div>
    </ClayCard>
  );
}

// ─── MAIN ───

function formatFreeSlots(count: number): string {
  if (count === 1) return '1 prosto mesto';
  if (count === 2) return '2 mesti na voljo';
  if (count === 3 || count === 4) return `${count} mesta na voljo`;
  return `${count} mest na voljo`;
}

function formatScanCount(count: number): string {
  if (count === 1) return 'analiza';
  if (count === 2) return 'analizi';
  if (count === 3 || count === 4) return 'analize';
  return 'analiz';
}

function formatSlotsAccusative(count: number): string {
  if (count === 1) return '1 prosto mesto';
  if (count === 2) return '2 mesti';
  if (count === 3 || count === 4) return `${count} mesta`;
  return `${count} mest`;
}

type SortKey = 'score' | 'scans' | 'name' | 'trend';

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'score', label: 'Po oceni' },
  { key: 'scans', label: 'Po skeniranjih' },
  { key: 'trend', label: 'Po trendu' },
  { key: 'name', label: 'Po imenu' },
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
      a.download = `geoo-izvoz-podatkov-${new Date().toISOString().slice(0, 10)}.json`;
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

  const planLabel = isCanceled
    ? 'Preklicana naročnina'
    : isTrialExpired
      ? 'Preizkus potekel'
      : isTrial
        ? 'Brezplačni testni paket'
        : currentUser?.plan === 'pro'
          ? 'Paket Pro'
          : currentUser?.plan === 'agency'
            ? 'Paket Agencija'
            : 'Paket Štart';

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

  const usedCreditsCount = currentUser?.usedCredits != null
    ? currentUser.usedCredits
    : (isAdm ? Math.round(usdToCredits(kpis.spendMtd || 0)) : (credits.used || Math.round(usdToCredits(kpis.spendMtd || 0))));

  const usedCreditsSub = currentUser?.monthlyCredits
    ? `${formatNumber(kpis.totalScans)} analiz · od ${formatNumber(currentUser.monthlyCredits)} vključenih`
    : `${formatNumber(kpis.totalScans)} izvedenih analiz`;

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
              <h1 className="clay-title text-2xl font-semibold">Analytics &amp; Logs</h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 text-zinc-700 border border-zinc-200 font-mono">
                Live DB
              </span>
            </div>
            <p className="clay-muted mt-1 text-[13px]">
              Real API call cost, latency, token usage, failure rates, monitoring runs, and system events.
            </p>
          </div>
        </div>
      ) : tab === 'agency_settings' ? (
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="clay-title text-2xl font-semibold">Settings</h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 text-zinc-700 border border-zinc-200 font-mono">
                BYOK · Local
              </span>
            </div>
            <p className="clay-muted mt-1 text-[13px]">
              Manage provider API keys, default judge model, custom prompts, and white-label PDF branding.
            </p>
          </div>
        </div>
      ) : tab === 'agency_scans' ? (
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="clay-title text-2xl font-semibold">
                {isAgency ? 'Zgodovina vseh skeniranj' : 'Zgodovina analiz'}
              </h1>
              <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600 border border-zinc-200">
                {`${audits.length} ${formatScanCount(audits.length)}`}
              </span>
            </div>
            <p className="clay-muted mt-1 text-[13px]">
              {isAgency
                ? 'Kronološki pregled vseh izvedenih analiz strank in njihovih GEO rezultatov.'
                : 'Kronološki arhiv vseh preteklih analiz in primerjav vaših spletnih mest v AI iskalnikih.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {audits.length > 0 && (
              <ClayButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  const csv = exportScanHistoryToCsv(audits, isAgency ? 'Vse stranke agencije' : 'Moja spletna mesta');
                  downloadCsvFile(isAgency ? 'geo-agencija-vsa-skeniranja' : 'geo-zgodovina-analiz', csv);
                }}
                title="Izvozi vsa skeniranja v CSV za Excel ali PowerBI"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                Izvozi CSV
              </ClayButton>
            )}
            <div className="flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200/90 bg-white px-2.5">
              <Search className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
              <input
                maxLength={100}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Iskanje analiz…"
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
                {isAgency
                  ? (tab === 'agency_clients' ? 'Stranke agencije' : 'Nadzorna plošča agencije')
                  : 'Moje spletne strani'}
              </h1>
              {!isAgency && (
                <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-600 border border-zinc-200">
                  {`${planLabel} (${currentCount} / ${maxSites >= 999 ? '∞' : maxSites} mest)`}
                </span>
              )}
            </div>
            <p className="clay-muted mt-1 text-[13px]">
              {isAgency
                ? (tab === 'agency_clients'
                    ? 'Pregled in upravljanje profilov vaših naročnikov.'
                    : 'Pregled vseh strank, njihovih skeniranj in uspešnosti.')
                : 'Pregled vaših spletnih mest, njihovih skeniranj in primerjalne uspešnosti v AI iskalnikih.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onAddNewSite && (
              <ClayButton
                variant={isLimitReached ? 'ghost' : 'primary'}
                size="sm"
                onClick={onAddNewSite}
                title={isLimitReached ? 'Dosežena kvota v paketu' : (isAgency ? 'Dodaj novo stranko' : 'Dodaj novo spletno stran')}
              >
                <Plus className="h-4 w-4" />
                {isAgency ? 'Nova stranka' : 'Novo spletno mesto'}
              </ClayButton>
            )}
            {audits.length > 0 && (
              <ClayButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  const csv = exportScanHistoryToCsv(audits, isAgency ? 'Vse stranke agencije' : 'Moja spletna mesta');
                  downloadCsvFile(isAgency ? 'geo-agencija-vsa-skeniranja' : 'geo-moja-spletna-mesta', csv);
                }}
                title="Izvozi vsa skeniranja v CSV za Excel ali PowerBI"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                Izvozi CSV
              </ClayButton>
            )}
            <div className="flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200/90 bg-white px-2.5">
              <Search className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
              <input
                maxLength={100}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isAgency ? 'Iskanje strank…' : 'Iskanje spletnih mest…'}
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
              Dobrodošli v delovnem prostoru GEOO
            </h2>
            <p className="clay-muted text-sm sm:text-base leading-relaxed">
              {isAgency
                ? 'Začnite z dodajanjem svojih naročnikov in strank. Spremljajte njihovo prepoznavnost v AI iskalnikih ter pripravljajte izvršna poročila.'
                : 'Začnite z merjenjem in optimizacijo prisotnosti vaše blagovne znamke v vodilnih AI iskalnikih (ChatGPT, Perplexity, Gemini in Copilot).'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl w-full text-left my-2">
            <div className="bg-white/90 backdrop-blur-xs p-4 rounded-xl border border-zinc-200/80 shadow-2xs space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-zinc-900">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold">1</span>
                {isAgency ? 'Dodajte stranko' : 'Dodajte spletno stran'}
              </div>
              <p className="text-xs text-zinc-500 leading-relaxed">
                Vnesite domeno vaše spletne strani ali trgovine. Sistem samodejno prepozna blagovno znamko in panogo.
              </p>
            </div>

            <div className="bg-white/90 backdrop-blur-xs p-4 rounded-xl border border-zinc-200/80 shadow-2xs space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-zinc-900">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-100 text-sky-700 text-[11px] font-bold">2</span>
                Zaženite GEO analizo
              </div>
              <p className="text-xs text-zinc-500 leading-relaxed">
                Skenirajte vidnost, citirane vire in odgovore modelov glede vaših produktov in konkurence.
              </p>
            </div>

            <div className="bg-white/90 backdrop-blur-xs p-4 rounded-xl border border-zinc-200/80 shadow-2xs space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-zinc-900">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-violet-100 text-violet-700 text-[11px] font-bold">3</span>
                Optimizirajte vsebino
              </div>
              <p className="text-xs text-zinc-500 leading-relaxed">
                Uporabite akcijska priporočila za robote, strukturirane podatke in vire za prevlado v odgovorih AI.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            {onAddNewSite && (
              <ClayButton variant="primary" size="lg" onClick={onAddNewSite} className="px-6 py-3 text-sm font-semibold shadow-md">
                <Plus className="h-5 w-5 mr-1" />
                {isAgency ? 'Dodaj prvo stranko' : 'Dodaj prvo spletno stran'}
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
                <span className="text-[11px] font-medium text-zinc-500 truncate">{isAgency ? 'Stranke' : 'Spletna mesta'}</span>
                <span className="clay-title text-2xl font-bold tabular-nums mt-1">
                  {isAgency ? formatNumber(kpis.clients) : `${formatNumber(currentCount)} / ${maxSites >= 999 ? '∞' : maxSites}`}
                </span>
                <span className="text-[11px] text-zinc-400 truncate mt-0.5">
                  {!isAgency ? (remainingSlots > 0 ? formatFreeSlots(remainingSlots) : 'Zasedena vsa mesta') : `${companies.length - kpis.unscannedClients} analiziranih`}
                </span>
              </div>
              <div className="px-4 py-3.5 flex flex-col justify-between min-w-0">
                <span className="text-[11px] font-medium text-zinc-500 truncate">Skupno skeniranj</span>
                <span className="clay-title text-2xl font-bold tabular-nums mt-1">{formatNumber(kpis.totalScans)}</span>
                <span className="text-[11px] text-zinc-400 truncate mt-0.5">vseh analiz</span>
              </div>
              <div className="px-4 py-3.5 flex flex-col justify-between min-w-0">
                <span className="text-[11px] font-medium text-zinc-500 truncate">Povprečna ocena</span>
                <span className="clay-title text-2xl font-bold tabular-nums mt-1">{formatScore(kpis.avgScore)}</span>
                <span className="text-[11px] text-zinc-400 truncate mt-0.5">od 100 točk</span>
              </div>
              <div className="px-4 py-3.5 flex flex-col justify-between min-w-0">
                <span className="text-[11px] font-medium text-zinc-500 truncate">{isAgency ? 'Najboljša stranka' : 'Najboljša stran'}</span>
                <span className="clay-title text-2xl font-bold tabular-nums mt-1">
                  {kpis.topPerformer ? formatScore(kpis.topPerformer.score) : '—'}
                </span>
                <span className="text-[11px] text-zinc-500 truncate mt-0.5">{kpis.topPerformer?.name || 'ni podatkov'}</span>
              </div>
              <div className="px-4 py-3.5 flex flex-col justify-between min-w-0">
                <span className="text-[11px] font-medium text-zinc-500 truncate">API Credits</span>
                <span className="clay-title text-2xl font-bold tabular-nums mt-1">{formatNumber(usedCreditsCount)}</span>
                <span className="text-[11px] text-zinc-400 truncate mt-0.5">{usedCreditsSub}</span>
              </div>
              <div className="px-4 py-3.5 flex flex-col justify-between min-w-0">
                <span className="text-[11px] font-medium text-zinc-500 truncate">Skeniranj ta teden</span>
                <span className="clay-title text-2xl font-bold tabular-nums mt-1">{formatNumber(kpis.scansThisWeek)}</span>
                <span className="text-[11px] text-zinc-400 truncate mt-0.5">
                  {kpis.unscannedClients > 0 ? `${kpis.unscannedClients} ${isAgency ? 'brez skeniranja' : 'brez analiz'}` : 'zadnjih 7 dni'}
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
              {isAgency
                ? `Stranke (${formatNumber(visibleClients.length)})`
                : `Spletna mesta (${formatNumber(currentCount)} / ${maxSites >= 999 ? '∞' : maxSites})`}
            </h2>
            {!isAgency && (
              <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                remainingSlots > 0
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border border-amber-200'
              }`}>
                {remainingSlots > 0
                  ? `Še ${formatFreeSlots(remainingSlots)}`
                  : `Paket zapolnjen (${currentCount} / ${maxSites})`}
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
                {s.label}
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
                ? 'Ni zadetkov za vaše iskanje.'
                : (isAgency ? 'Ni še dodanih naročnikov ali strank.' : 'Nimate še dodanih spletnih mest.')}
            </p>
            <p className="clay-muted mt-1 text-[12px] max-w-sm mx-auto">
              {isAgency
                ? 'Dodajte svojo prvo stranko in začnite meriti njeno prepoznavnost v AI iskalnikih.'
                : maxSites === 1
                  ? 'V vašem paketu lahko spremljate 1 spletno mesto.'
                  : maxSites === 2
                    ? 'V vašem paketu lahko spremljate do 2 spletni mesti.'
                    : maxSites === 3 || maxSites === 4
                      ? `V vašem paketu lahko spremljate do ${maxSites} spletna mesta.`
                      : `V vašem paketu lahko spremljate do ${maxSites} različnih spletnih mest.`}
            </p>
            {!query && onAddNewSite && (
              <div className="mt-4">
                <ClayButton variant="primary" size="sm" onClick={onAddNewSite}>
                  <Plus className="h-4 w-4" />
                  {isAgency ? 'Dodaj prvo stranko' : 'Dodaj prvo spletno stran'}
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
                        ? `Pripravljeno za prvo analizo (${unscannedClients.length})`
                        : isAgency
                          ? 'Dodajanje stranke'
                          : 'Dodajanje spletne strani'}
                    </span>
                    <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                      {currentCount} / {maxSites >= 999 ? '∞' : maxSites} mest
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
                            Brez opravljenih meritev
                          </span>
                          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-zinc-900 group-hover:translate-x-0.5 transition-transform">
                            Začni analizo
                            <ArrowRight className="h-3.5 w-3.5 text-zinc-500" />
                          </span>
                          {onDeleteCompany && (
                            <button
                              type="button"
                              aria-label={`Odstrani ${c.name}`}
                              title="Odstrani spletno mesto"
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
                              {isAgency ? 'Dodaj novo stranko' : 'Dodaj novo spletno stran'}
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[12px] font-medium text-zinc-500 group-hover:text-zinc-900">
                            {isAgency ? 'Odpri čarovnika za stranko' : 'Dodaj spletno mesto'}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </span>
                        </button>
                      ) : isLimitReached ? (
                        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-amber-50/40">
                          <div className="flex items-center gap-2.5 text-xs text-amber-900">
                            <Lock className="h-4 w-4 text-amber-700 shrink-0" />
                            <span>
                              {isAgency
                                ? 'Dosegli ste kvoto naročniškega paketa.'
                                : `Dosegli ste kvoto paketa (${currentCount} / ${maxSites} mest).`}
                            </span>
                          </div>
                          <a
                            href="#"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-zinc-800 transition-colors"
                          >
                            <span>Manage in Settings</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </a>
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
                Arhiv vseh skeniranj ({formatNumber(visibleScans.length)})
              </h2>
              <p className="clay-muted text-[12px]">
                {query ? `Zadetki za iskanje "${query}"` : 'Kronološki seznam vseh izvedenih analiz z ocenami in podrobnostmi'}
              </p>
            </div>
            {visibleScans.length > 0 && (
              <span className="text-[11px] font-medium text-zinc-500">
                Kliknite na analizo za podroben vpogled
              </span>
            )}
          </div>

          {visibleScans.length === 0 ? (
            <ClayCard variant="sunken" pad="lg" className="text-center py-10">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400">
                <History className="h-6 w-6" />
              </div>
              <p className="clay-muted mt-3 text-[14px] font-medium">
                {query ? 'Ni zadetkov za vaše iskanje.' : 'Ni še zabeleženih analiz.'}
              </p>
              <p className="clay-muted mt-1 text-[12px] max-w-sm mx-auto">
                Ko boste zagnali analizo spletnega mesta, se bo poročilo samodejno arhiviralo tukaj.
              </p>
            </ClayCard>
          ) : (
            <div className="rounded-xl border border-zinc-200/90 bg-white divide-y divide-zinc-100 overflow-hidden">
              {visibleScans.map((scan) => {
                const score = Math.round(scan.geoScore ?? (scan as any).overallScore ?? 0);
                const grade = gradeFromScoreLocal(score);
                const rawTs = scan.createdAt || scan.timestamp;
                const dateStr = rawTs
                  ? new Date(rawTs).toLocaleDateString('sl-SI', {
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
                              <span>{scan.queries.length} vprašanj</span>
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
                        Odpri analizo →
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
            {isAgency ? 'Lestvica strank' : 'Primerjava vaših spletnih mest'}
          </h2>
          {leaderboard.length === 0 ? (
            <p className="clay-muted text-[13px]">
              {isAgency ? 'Ni ocenjenih strank.' : 'Ni ocenjenih spletnih mest.'}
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
                  onClick={() => onSelectCompany(c.companyId)}
                />
              ))}
            </div>
          )}
        </ClayCard>

        <ClayCard pad="md" className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="clay-title text-[15px] font-semibold">Aktivnost skeniranja</h2>
            <span className="clay-muted text-[11px]">zadnjih 12 tednov</span>
          </div>
          <ActivityCalendar activity={overview.activity} />
        </ClayCard>
      </div>
      )}

      {/* ── ROW 4: GRADE DISTRIBUTION + ATTENTION ── */}
      {(tab === 'agency_overview' || tab === 'agency_clients') && (
      <div className={`grid grid-cols-1 ${isCopilotOpen ? '2xl:grid-cols-2' : 'lg:grid-cols-2'} gap-4`}>
        <ClayCard pad="md" className="flex flex-col gap-3">
          <h2 className="clay-title text-[15px] font-semibold">Porazdelitev ocen</h2>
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
                  {formatNumber(g.count)}
                </span>
              </div>
            ))}
          </div>
        </ClayCard>

        <ClayCard pad="md" className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="clay-title text-[15px] font-semibold">Potrebna pozornost</h2>
            <ClayChip tone={attention.length ? 'rose' : 'mint'} size="sm">
              {formatNumber(attention.length)}
            </ClayChip>
          </div>
          {attention.length === 0 ? (
            <p className="clay-muted text-[13px]">
              {isAgency ? 'Vse stranke so v redu. 🎉' : 'Vsa vaša spletna mesta so v redu. 🎉'}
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
              Odstranim {pendingDelete.name}?
            </h3>
            <p className="mt-2 text-[14px] leading-relaxed text-zinc-600">
              Izbrisali se bodo profil spletnega mesta in vsa njegova skeniranja
              ({formatNumber(pendingDelete.scanCount)}) ter zgodovina poizvedb. Tega ni mogoče razveljaviti.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="rounded-lg px-4 py-2 text-[14px] font-medium text-zinc-700 hover:bg-zinc-100 cursor-pointer"
              >
                Prekliči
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
                {deleting ? 'Brišem…' : 'Izbriši vse'}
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
