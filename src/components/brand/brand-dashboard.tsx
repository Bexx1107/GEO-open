'use client';

// ─── BRAND DASHBOARD ───
// The per-client analytics view. Shown when a brand is selected from the
// agency overview. Every panel reads from buildBrandOverview().

import * as React from 'react';
import type { GEOScoreResult, CompanyProfile, AgencySettings, UserSession } from '@/lib/types';
import { BrandMonitoringCard } from './brand-monitoring-card';
import { buildBrandOverview, isTechnicalOnlyScan, isMonitoringScan, isExternalWebCitation } from '@/lib/analytics/aggregate';
import { engineLabel } from '@/lib/analytics/categories';
import {
  formatNumber,
  formatScore,
  formatDelta,
  formatCurrency,
  formatPercent,
  formatDate,
  formatRelative,
  gradeTone,
  deltaTone,
} from '@/lib/analytics/format';
import { ClayCard, ClayWell, ClayChip, ClayButton } from '@/components/clay';
import { LineChart } from '@/components/ui/line-chart';
import { AuditCompareModal } from '@/components/audit-compare-modal';
import { ExecutivePortfolioReportModal } from '@/components/executive-portfolio-report-modal';
import { exportScanHistoryToCsv, downloadCsvFile } from '@/lib/analytics/export';
import { GitCompareArrows, Check, Trash2, Eye, Wrench, Sparkles, FileSpreadsheet, Printer, ArrowLeft, ArrowRight, Globe } from 'lucide-react';

// ─── LOCAL PRIMITIVES ───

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


function Sparkline({
  values,
  tone = 'var(--clay-lavender)',
  className = 'h-10 w-full',
}: {
  values: number[];
  tone?: string;
  className?: string;
}) {
  if (values.length < 2) return <div className={className} aria-hidden />;
  const w = 100;
  const h = 40;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - ((v - min) / span) * (h - 8) - 4;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={className} aria-hidden>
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

function KpiTile({
  label,
  value,
  unit,
  sub,
  delta,
  tone = 'lavender',
}: {
  label: string;
  value: string;
  unit?: string;
  sub?: string;
  delta?: number | null;
  tone?: 'lavender' | 'mint' | 'peach' | 'sky' | 'butter' | 'rose';
}) {
  const dt = deltaTone(delta);
  return (
    <ClayCard pad="md" className="flex flex-col justify-between h-full">
      <div className="min-w-0">
        <span className="clay-muted text-[11px] font-medium tracking-wide min-h-[28px] flex items-start leading-snug" title={label}>
          {label}
        </span>
        <div className="flex items-baseline gap-1 mt-1">
          <span className="clay-title text-2xl font-bold leading-none tabular-nums">{value}</span>
          {unit && <span className="clay-muted text-[12px] font-medium">{unit}</span>}
        </div>
      </div>
      <div className="flex items-center gap-1.5 min-h-[22px] mt-2">
        {delta != null ? (
          <ClayChip tone={dt === 'up' ? 'mint' : dt === 'down' ? 'rose' : 'neutral'} size="sm">
            {formatDelta(delta)}
          </ClayChip>
        ) : sub ? (
          <span className="clay-muted truncate text-[11px]">{sub}</span>
        ) : null}
      </div>
    </ClayCard>
  );
}

/** Horizontal bar with an optional benchmark marker. */
function Bar({
  label,
  value,
  max = 100,
  benchmark,
  tone = 'var(--clay-lavender)',
  hint,
}: {
  label: string;
  value: number;
  max?: number;
  benchmark?: number;
  tone?: string;
  hint?: string;
}) {
  const pct = max > 0 ? Math.max(1.5, (value / max) * 100) : 0;
  const benchPct = benchmark != null && max > 0 ? (benchmark / max) * 100 : null;
  return (
    <div className="flex items-center gap-3" title={hint}>
      <span className="w-32 shrink-0 truncate text-[12px] font-medium">{label}</span>
      <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100">
        <span
          className="block h-full rounded-full transition-[width] duration-500"
          style={{
            width: `${pct}%`,
            backgroundColor: tone,
          }}
        />
        {benchPct != null && (
          <span
            className="absolute top-0 h-full w-[2px] bg-zinc-400"
            style={{ left: `${Math.min(100, benchPct)}%` }}
          />
        )}
      </div>
      <span className="w-10 shrink-0 text-right text-[12px] font-semibold tabular-nums">
        {formatScore(value)}
      </span>
    </div>
  );
}

/** 16-axis radar, pure SVG. Numbered vertices + legend for readability. */
function Radar({
  axes,
  size = 300,
}: {
  axes: { label: string; score: number; benchmark: number }[];
  size?: number;
}) {
  if (axes.length < 3) return null;
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 22;
  const n = axes.length;

  const point = (i: number, v: number) => {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2;
    const rad = (Math.max(0, Math.min(100, v)) / 100) * r;
    return [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad] as const;
  };

  const poly = (vals: number[]) =>
    vals.map((v, i) => point(i, v).join(',')).join(' ');

  const rings = [25, 50, 75, 100];

  return (
    <div className="flex flex-col gap-3">
      <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto h-auto w-full max-w-[320px]">
        {rings.map((ring) => (
          <polygon
            key={ring}
            points={poly(axes.map(() => ring))}
            fill="none"
            stroke="rgba(16,24,40,0.08)"
            strokeWidth={1}
          />
        ))}
        {axes.map((_, i) => {
          const [x, y] = point(i, 100);
          return (
            <line
              key={i}
              x1={cx}
              y1={cy}
              x2={x}
              y2={y}
              stroke="rgba(16,24,40,0.07)"
              strokeWidth={1}
            />
          );
        })}
        {/* benchmark */}
        <polygon
          points={poly(axes.map((a) => a.benchmark))}
          fill="rgba(16,24,40,0.06)"
          stroke="rgba(16,24,40,0.35)"
          strokeWidth={1.5}
          strokeDasharray="4 3"
        />
        {/* score */}
        <polygon
          points={poly(axes.map((a) => a.score))}
          fill="rgba(10,132,255,0.16)"
          stroke="var(--clay-accent)"
          strokeWidth={2}
          strokeLinejoin="round"
        />
        {/* numbered vertex badges */}
        {axes.map((_, i) => {
          const [x, y] = point(i, 100);
          const a = (Math.PI * 2 * i) / n - Math.PI / 2;
          const lx = cx + Math.cos(a) * (r + 14);
          const ly = cy + Math.sin(a) * (r + 14);
          return (
            <g key={i}>
              <circle
                cx={lx}
                cy={ly}
                r={8}
                fill="var(--clay-surface)"
                stroke="rgba(16,24,40,0.18)"
                strokeWidth={1}
              />
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-[var(--clay-ink-muted)]"
                style={{ fontSize: 8, fontWeight: 700 }}
              >
                {i + 1}
              </text>
            </g>
          );
        })}
      </svg>

      {/* legend */}
      <div className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
        {axes.map((a, i) => (
          <div key={a.label} className="flex items-center gap-2 text-[11px] leading-tight">
            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-zinc-100 text-[9px] font-bold text-zinc-600">
              {i + 1}
            </span>
            <span className="truncate text-zinc-600">{a.label}</span>
            <span className="ml-auto font-mono font-semibold text-zinc-900">
              {Math.round(a.score)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Donut for small part-to-whole mixes. */
function Donut({
  data,
  size = 150,
}: {
  data: { label: string; value: number; color: string }[];
  size?: number;
}) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total <= 0) return <p className="clay-muted text-[13px]">Ni podatkov.</p>;
  const r = size / 2 - 14;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex items-center gap-4">
      <svg viewBox={`0 0 ${size} ${size}`} className="h-[150px] w-[150px] shrink-0">
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          {data.map((d) => {
            const frac = d.value / total;
            const dash = frac * c;
            const el = (
              <circle
                key={d.label}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={d.color}
                strokeWidth={16}
                strokeDasharray={`${dash} ${c - dash}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              />
            );
            offset += dash;
            return el;
          })}
        </g>
      </svg>
      <div className="flex min-w-0 flex-col gap-1.5">
        {data.map((d) => (
          <div key={d.label} className="flex items-center gap-2 text-[12px]">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: d.color }} />
            <span className="truncate">{d.label}</span>
            <span className="clay-muted ml-auto tabular-nums">{formatNumber(d.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const PILLAR_TONE: Record<string, string> = {
  Vsebina: 'var(--clay-lavender)',
  Podatki: 'var(--clay-sky)',
  Avtoriteta: 'var(--clay-mint)',
  Tehnika: 'var(--clay-butter)',
  Konkurenca: 'var(--clay-peach)',
};

// ─── MAIN ───

export function BrandDashboard({
  company,
  audits,
  onBack,
  onStartAudit,
  onDeleteAudit,
  onViewAudit,
  agencySettings,
  currentUser,
  onOpenUpgradeModal,
  onCompanyUpdated,
}: {
  company: CompanyProfile;
  audits: GEOScoreResult[];
  onBack: () => void;
  onStartAudit?: () => void;
  onDeleteAudit?: (id: string) => void;
  onViewAudit?: (audit: GEOScoreResult) => void;
  agencySettings?: AgencySettings;
  currentUser?: {
    id?: string;
    userId?: string;
    role?: 'admin' | 'member' | string;
    plan?: string;
    subscriptionStatus?: string;
    [key: string]: any;
  } | null;
  onOpenUpgradeModal?: () => void;
  onCompanyUpdated?: (company: CompanyProfile) => void;
}) {
  const [portfolioReportOpen, setPortfolioReportOpen] = React.useState(false);
  const companyAudits = React.useMemo(() => {
    const compDomain = (company.domain || '').toLowerCase().trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').split('/')[0];
    const compName = company.name.toLowerCase().trim();
    return audits
      .filter((a) => {
        if (a.companyId && a.companyId === company.id) return true;
        if (a.brandName && a.brandName.toLowerCase().trim() === compName) return true;
        if (compDomain && a.targetUrl) {
          const auditDomain = a.targetUrl.toLowerCase().trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').split('/')[0];
          if (auditDomain && auditDomain === compDomain) return true;
        }
        return false;
      })
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [audits, company]);

  const handleExportCsv = () => {
    const csv = exportScanHistoryToCsv(companyAudits, company.name);
    downloadCsvFile(
      `geo-zgodovina-${company.name.toLowerCase().replace(/\s+/g, '-')}`,
      csv,
    );
  };

  const latest = companyAudits[0] ?? null;

  // ── Selected scan (which scan's results are shown) ──
  const [selectedAuditId, setSelectedAuditId] = React.useState<string | null>(null);
  const selectedAudit =
    companyAudits.find((a) => a.id === selectedAuditId) ?? latest;
  const overview = React.useMemo(
    () => buildBrandOverview(selectedAudit, companyAudits, company),
    [selectedAudit, companyAudits, company],
  );

  // AI engine activity: prioritize actual query observations (engineCoverage), fallback to spendBreakdown or enginesUsed
  // NOTE: Must stay above any early return so hook count never changes across renders (React #310).
  const engineActivity = React.useMemo(() => {
    const cov = overview?.engineCoverage;
    const spend = overview?.spendBreakdown;
    if (cov && cov.length > 0) {
      return cov.map((e) => ({
        engine: e.engine,
        label: engineLabel(e.engine),
        queries: e.count,
      }));
    }
    if (spend && spend.length > 0) {
      return spend.map((s) => ({
        engine: s.engine,
        label: engineLabel(s.engine),
        queries: s.queries || 1,
      }));
    }
    if (selectedAudit?.enginesUsed && selectedAudit.enginesUsed.length > 0) {
      return selectedAudit.enginesUsed.map((e) => ({
        engine: e,
        label: engineLabel(e),
        queries: 1,
      }));
    }
    return [];
  }, [overview?.engineCoverage, overview?.spendBreakdown, selectedAudit]);

  // ── Compare state (local to the brand view) ──
  const [compareA, setCompareA] = React.useState<GEOScoreResult | null>(null);
  const [compareB, setCompareB] = React.useState<GEOScoreResult | null>(null);
  const [compareOpen, setCompareOpen] = React.useState(false);

  const toggleCompare = (audit: GEOScoreResult) => {
    // Deselect if already chosen
    if (compareA?.id === audit.id) {
      setCompareA(compareB);
      setCompareB(null);
      return;
    }
    if (compareB?.id === audit.id) {
      setCompareB(null);
      return;
    }
    // Fill first empty slot
    if (!compareA) {
      setCompareA(audit);
    } else if (!compareB) {
      setCompareB(audit);
    } else {
      // Both full → replace B
      setCompareB(audit);
    }
  };

  const openCompare = () => {
    if (compareA && compareB) setCompareOpen(true);
  };

  if (!selectedAudit || !overview) {
    const isAgency = currentUser?.role === 'admin' || currentUser?.plan === 'agency';
    return (
      <div className="flex flex-col gap-6 max-w-2xl mx-auto py-8">
        <ClayCard pad="lg" className="flex flex-col items-center gap-4 text-center border-2 border-dashed border-zinc-200">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <Globe className="h-7 w-7" />
          </div>
          <div>
            <div className="flex items-center justify-center gap-2 mb-1">
              <h1 className="clay-title text-2xl font-bold">{company.name}</h1>
              {company.industry && (
                <ClayChip tone="mint" size="sm">{company.industry}</ClayChip>
              )}
            </div>
            {company.domain && (
              <p className="text-xs text-zinc-400 font-mono">{company.domain}</p>
            )}
          </div>
          <p className="clay-muted text-[13px] max-w-md">
            Za to spletno mesto še ni izvedenih analiz. Zaženite prvo analizo in preverite, kako vas vidijo in priporočajo ChatGPT, Perplexity, Gemini in Copilot.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <ClayButton variant="ghost" onClick={onBack}>
              {isAgency ? '← Nazaj na agencijo' : '← Nazaj na vsa spletna mesta'}
            </ClayButton>
            {onStartAudit && (
              <ClayButton variant="primary" onClick={onStartAudit}>
                <Sparkles className="w-4 h-4 mr-1.5" />
                Zaženi prvo GEO analizo
              </ClayButton>
            )}
          </div>
        </ClayCard>
      </div>
    );
  }

  const { kpis, scoreTrend, categoryRadar, categoryBars, gapBars, competitorBoard, positionMix, citedSources: rawCitedSources, spendBreakdown, engineCoverage, trust, technical, dataQuality } = overview;
  const citedSources = (rawCitedSources || []).filter((s) => isExternalWebCitation(s.domain));

  const history = companyAudits.map((a) => a.geoScore).reverse();
  const maxLeader = competitorBoard.length ? Math.max(...competitorBoard.map((c) => c.shareOfModel)) : 100;
  const maxSource = citedSources.length ? Math.max(...citedSources.map((s) => s.count)) : 1;

  const maxQueries = engineActivity.length ? Math.max(...engineActivity.map((s) => s.queries || 1)) : 1;

  const POSITION_COLORS = ['var(--clay-mint)', 'var(--clay-sky)', 'var(--clay-butter)', 'var(--clay-peach)'];
  const SOURCE_COLORS = ['var(--clay-lavender)', 'var(--clay-sky)', 'var(--clay-mint)', 'var(--clay-butter)', 'var(--clay-peach)', 'var(--clay-rose)'];

  return (
    <div className="flex flex-col gap-6">
      {/* ── UNIFIED ARCHITECTURAL BRAND HEADER + SCORE MATRIX ── */}
      <div className="rounded-xl border border-zinc-200/90 bg-white overflow-hidden">
        {/* Top toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-zinc-200/80">
          <div className="flex items-center gap-3 min-w-0">
            <ClayButton variant="ghost" size="sm" onClick={onBack} title="Nazaj na seznam strank">
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Nazaj</span>
            </ClayButton>
            <div className="h-5 w-px bg-zinc-200 hidden sm:block" />
            <CompanyFavicon name={company.name} domain={company.domain} size={30} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="clay-title text-xl sm:text-2xl font-bold truncate">{company.name}</h1>
                {overview.isTechnicalOnly && (
                  <ClayChip tone="peach" size="sm">Samo tehnični pregled</ClayChip>
                )}
              </div>
              <p className="text-[12px] text-zinc-500 font-mono truncate mt-0.5">
                {company.domain || company.industry} · {formatNumber(companyAudits.length)}{' '}
                {companyAudits.length === 1 ? 'skeniranje' : companyAudits.length === 2 ? 'skeniranji' : 'skeniranj'} ·{' '}
                {selectedAudit.id === latest.id
                  ? `zadnje ${formatRelative(latest.timestamp)}`
                  : `prikazano ${formatRelative(selectedAudit.timestamp)}`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {companyAudits.length > 0 && (
              <>
                <ClayButton variant="ghost" size="sm" onClick={handleExportCsv} title="Izvozi CSV">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-zinc-500" />
                  <span>CSV</span>
                </ClayButton>
                <ClayButton variant="ghost" size="sm" onClick={() => setPortfolioReportOpen(true)} title="Direktorsko PDF poročilo">
                  <Printer className="h-3.5 w-3.5 text-zinc-500" />
                  <span>PDF</span>
                </ClayButton>
              </>
            )}
            {onStartAudit && (
              <ClayButton variant="default" size="sm" onClick={onStartAudit}>
                Novo skeniranje
              </ClayButton>
            )}
            {latest && (
              <ClayButton
                variant="primary"
                size="sm"
                onClick={() => {
                  if (onViewAudit) onViewAudit(latest);
                  else setSelectedAuditId(latest.id);
                }}
              >
                <span>Odpri poročilo</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </ClayButton>
            )}
          </div>
        </div>

        {/* Hairline-divided primary score + 4 distinct KPI cells (no redundant triple 87% cards) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200/80">
          <div className="lg:col-span-4 px-5 py-4 flex items-center justify-between gap-4">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                {overview.isTechnicalOnly ? 'Tehnična ocena' : 'Skupna GEO ocena'}
              </div>
              <div className="flex items-baseline gap-1.5 mt-1">
                <span className="font-display clay-title text-3xl sm:text-4xl font-bold tabular-nums leading-none">
                  {formatScore(kpis.geoScore)}
                </span>
                <span className="text-xs text-zinc-400 font-mono">/ 100</span>
              </div>
              <div className="text-[11px] text-zinc-500 font-mono mt-1.5 tabular-nums">
                {new Date(selectedAudit.timestamp).toLocaleString('sl-SI', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              {selectedAudit.grade && (
                <span className="inline-flex h-8 min-w-8 px-2 items-center justify-center rounded-lg bg-zinc-950 text-white font-mono text-sm font-bold">
                  {selectedAudit.grade}
                </span>
              )}
              {kpis.delta != null && (
                <ClayChip tone={deltaTone(kpis.delta) === 'up' ? 'mint' : deltaTone(kpis.delta) === 'down' ? 'rose' : 'neutral'} size="sm">
                  {formatDelta(kpis.delta)}
                </ClayChip>
              )}
            </div>
          </div>

          {overview.isTechnicalOnly ? (
            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-zinc-200/80">
              <div className="px-4 py-4 flex flex-col justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Dostop za robote</span>
                <span className="text-xl font-bold text-zinc-950 tabular-nums mt-1.5">
                  {technical?.botProbes ? `${technical.botProbes.filter((b) => b.accessible).length}/${technical.botProbes.length}` : '—'}
                </span>
                <span className="text-[11px] text-zinc-400 mt-1">GPTBot, Claude, itd.</span>
              </div>
              <div className="px-4 py-4 flex flex-col justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Čistoča za LLM</span>
                <span className="text-xl font-bold text-zinc-950 tabular-nums mt-1.5">
                  {technical ? `${Math.round(technical.ragCleanRatio)}%` : '—'}
                </span>
                <span className="text-[11px] text-zinc-400 mt-1">RAG Clean Index</span>
              </div>
              <div className="px-4 py-4 flex flex-col justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Gostota dejstev</span>
                <span className="text-xl font-bold text-zinc-950 tabular-nums mt-1.5">
                  {technical ? `${technical.factDensityRatio}/100` : '—'}
                </span>
                <span className="text-[11px] text-zinc-400 mt-1">na 100 besed</span>
              </div>
              <div className="px-4 py-4 flex flex-col justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Direktni odgovori</span>
                <span className="text-xl font-bold text-zinc-950 tabular-nums mt-1.5">
                  {technical ? `${Math.round(technical.directAnswerRatio)}%` : '—'}
                </span>
                <span className="text-[11px] text-zinc-400 mt-1">AEO pripravljenost</span>
              </div>
            </div>
          ) : (
            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-zinc-200/80">
              <div className="px-4 py-4 flex flex-col justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Delež priporočil</span>
                <span className="text-2xl font-bold text-zinc-950 tabular-nums mt-1.5">
                  {Math.round(kpis.shareOfModel)}%
                </span>
                <span className="text-[11px] text-zinc-400 mt-1">vseh AI poizvedb</span>
              </div>
              <div className="px-4 py-4 flex flex-col justify-between">
                <span className="text-[11px] font-medium text-zinc-500">1. mesto (#1)</span>
                <span className="text-2xl font-bold text-zinc-950 tabular-nums mt-1.5">
                  {Math.round(kpis.winRate)}%
                </span>
                <span className="text-[11px] text-zinc-400 mt-1">glavno priporočilo</span>
              </div>
              <div className="px-4 py-4 flex flex-col justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Med top 3</span>
                <span className="text-2xl font-bold text-zinc-950 tabular-nums mt-1.5">
                  {Math.round(kpis.podiumRate)}%
                </span>
                <span className="text-[11px] text-zinc-400 mt-1">uvrstitev na vrh</span>
              </div>
              <div className="px-4 py-4 flex flex-col justify-between">
                <span className="text-[11px] font-medium text-zinc-500">Pokritost modelov</span>
                <span className="text-2xl font-bold text-zinc-950 tabular-nums mt-1.5">
                  {Math.round(kpis.engineCoverage)}%
                </span>
                <span className="text-[11px] text-zinc-400 mt-1">AI iskalnikov</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── DAILY MONITORING CARD ── */}
      <BrandMonitoringCard
        company={company}
        currentUser={currentUser}
        onOpenUpgradeModal={onOpenUpgradeModal}
        onCompanyUpdated={onCompanyUpdated}
      />

      {/* ── PAST SCANS ── */}
      <ClayCard pad="md" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="clay-title text-[15px] font-semibold">Zgodovina preteklih analiz & primerjava</h2>
          <div className="flex items-center gap-2">
            {compareA && compareB && (
              <ClayButton variant="primary" size="sm" onClick={openCompare}>
                <GitCompareArrows className="h-3.5 w-3.5" />
                Primerjaj ({formatDate(compareA.timestamp)} ↔ {formatDate(compareB.timestamp)})
              </ClayButton>
            )}
            <span className="clay-muted text-[11px]">
              {compareA ? (compareB ? '2 izbrani' : '1 izbrana') : 'Izberi 2 za primerjavo'}
            </span>
          </div>
        </div>

        {companyAudits.length === 0 ? (
          <p className="clay-muted text-[13px]">Ni preteklih skeniranj.</p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {companyAudits.map((a, i) => {
              const isTechAudit = isTechnicalOnlyScan(a);
              const prev = companyAudits[i + 1];
              const delta = prev ? a.geoScore - prev.geoScore : null;
              const isA = compareA?.id === a.id;
              const isB = compareB?.id === a.id;
              const selected = isA || isB;
              const isViewing = selectedAudit.id === a.id;
              return (
                <div
                  key={a.id}
                  onClick={() => toggleCompare(a)}
                  className={`cursor-pointer rounded-xl border p-3 text-left transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 ${
                    selected
                      ? 'border-zinc-900 bg-zinc-50'
                      : isViewing
                      ? 'border-zinc-300 bg-zinc-50/60'
                      : 'border-[rgba(16,24,40,0.08)] hover:bg-zinc-50/70'
                  }`}
                >
                  {/* Top on mobile, Left on desktop */}
                  <div className="flex items-center justify-between sm:justify-start gap-2 sm:gap-3 min-w-0">
                    <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          selected
                            ? 'border-[var(--clay-accent)] bg-[var(--clay-accent)] text-white'
                            : 'border-[rgba(16,24,40,0.2)]'
                        }`}
                      >
                        {selected && <Check className="h-3 w-3" />}
                      </span>
                      <span className="text-[12px] font-semibold tabular-nums shrink-0 text-zinc-900">
                        {new Date(a.timestamp).toLocaleString('sl-SI', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <span className="text-[11px] text-zinc-500 tabular-nums shrink-0 whitespace-nowrap">
                        {formatRelative(a.timestamp)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isTechAudit ? (
                        <ClayChip tone="peach" size="sm" className="whitespace-nowrap shrink-0">
                          Tehnika: {formatScore(a.geoScore)}
                        </ClayChip>
                      ) : isMonitoringScan(a) ? (
                        <ClayChip tone="sky" size="sm" className="whitespace-nowrap shrink-0">
                          Monitoring: {formatScore(a.geoScore)}
                        </ClayChip>
                      ) : (
                        <ClayChip tone={gradeTone(a.grade)} size="sm" className="whitespace-nowrap shrink-0">
                          {formatScore(a.geoScore)}
                        </ClayChip>
                      )}
                      {delta != null && !isTechAudit && (
                        <ClayChip
                          tone={deltaTone(delta) === 'up' ? 'mint' : deltaTone(delta) === 'down' ? 'rose' : 'neutral'}
                          size="sm"
                          className="whitespace-nowrap shrink-0"
                        >
                          {formatDelta(delta)}
                        </ClayChip>
                      )}
                    </div>
                  </div>

                  {/* Bottom on mobile, Right on desktop */}
                  <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 sm:ml-auto w-full sm:w-auto pt-1.5 sm:pt-0 border-t sm:border-t-0 border-zinc-100">
                    <span className="clay-muted text-[11px] shrink-0 sm:mr-1">
                      {isTechAudit ? 'Le tehnični pregled' : isMonitoringScan(a) ? 'Avt. monitoring' : 'Polna AI analiza'}
                    </span>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onViewAudit) {
                            onViewAudit(a);
                          } else {
                            setSelectedAuditId(a.id);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-200/90 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-900 transition-colors hover:bg-zinc-950 hover:text-white hover:border-zinc-950 cursor-pointer"
                        title="Prikaži celotno analizo"
                      >
                        <span>Odpri analizo</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                      {onDeleteAudit && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteAudit(a.id);
                          }}
                          className="shrink-0 rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          title="Izbriši"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ClayCard>

      {overview.isTechnicalOnly && (
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3.5 text-amber-950">
          <div className="flex items-start gap-3">
            <Wrench className="h-4 w-4 text-amber-700 mt-0.5 shrink-0" />
            <p className="text-xs leading-relaxed">
              Opravljen je bil le tehnični pregled kode (<strong>{formatScore(kpis.geoScore)} / 100</strong>). Za meritev dejanskih priporočil v ChatGPT, Gemini, Perplexity in Copilot zaženite polno AI analizo.
            </p>
          </div>
          {onStartAudit && (
            <ClayButton variant="primary" size="sm" onClick={onStartAudit} className="shrink-0">
              Zaženi polno AI analizo
            </ClayButton>
          )}
        </div>
      )}

      {/* ── TREND + RADAR ── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ClayCard pad="md" className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="clay-title text-[15px] font-semibold">Trend ocene skozi čas</h2>
              <p className="clay-muted text-[11px] mt-0.5">GEO ocena, stopnja citiranja in pokritost motorjev</p>
            </div>
            <span className="clay-muted text-[11px] font-mono px-2 py-0.5 rounded-full bg-[rgba(16,24,40,0.04)] border border-[rgba(16,24,40,0.06)]">
              {formatNumber(scoreTrend.length)} skeniranj
            </span>
          </div>
          <div className="flex-1 min-h-[260px] w-full pt-1">
            {scoreTrend.length >= 2 ? (() => {
              const counts = new Map<string, number>();
              for (const item of scoreTrend) counts.set(item.label, (counts.get(item.label) || 0) + 1);
              const chartData = scoreTrend.map((t) => {
                const dt = new Date(t.date);
                const label = (counts.get(t.label) || 0) > 1 && !isNaN(dt.getTime())
                  ? `${t.label} · ${dt.toLocaleTimeString('sl-SI', { hour: '2-digit', minute: '2-digit' })}`
                  : t.label;
                return {
                  label,
                  geoScore: Math.round(t.geoScore * 10) / 10,
                  citationRate: Math.round(t.citationRate),
                  engineCoverage: Math.round(t.engineCoverage),
                };
              });
              return (
                <LineChart
                  data={chartData}
                  xKey="label"
                  height="100%"
                  domain={[0, 100]}
                  valueSuffix="%"
                  showGrid={true}
                  showDots={true}
                  showLegend={true}
                  series={[
                    { key: 'geoScore', label: 'GEO ocena', color: '#0a84ff' },
                    { key: 'citationRate', label: 'Pogostost omemb', color: '#10b981' },
                    { key: 'engineCoverage', label: 'Pokritost modelov', color: '#64748b', dashed: true, strokeWidth: 1.5 },
                  ]}
                />
              );
            })() : (
              <div className="h-full min-h-[220px] flex items-center justify-center text-xs text-zinc-400">
                Za prikaz grafa sta potrebni vsaj dve meritvi.
              </div>
            )}
          </div>
        </ClayCard>

        <ClayCard pad="md" className="flex flex-col gap-3">
          <h2 className="clay-title text-[15px] font-semibold">Radar 16 kategorij</h2>
          <Radar axes={categoryRadar} />
          <div className="clay-muted flex items-center justify-center gap-4 text-[11px]">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-4 rounded-full bg-[var(--clay-lavender)]" /> ocena
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-4 rounded-full bg-[rgba(16,24,40,0.25)]" /> referenca
            </span>
          </div>
        </ClayCard>
      </div>

      {/* ── CATEGORY BARS + GAPS ── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ClayCard pad="md" className="flex flex-col gap-3">
          <h2 className="clay-title text-[15px] font-semibold">Ocene po kategorijah</h2>
          <div className="flex flex-col gap-2">
            {categoryBars.map((c) => (
              <Bar
                key={c.key}
                label={c.label}
                value={c.score}
                benchmark={categoryRadar.find((r) => r.key === c.key)?.benchmark}
                tone={PILLAR_TONE[c.pillar] ?? 'var(--clay-lavender)'}
                hint={c.pillar}
              />
            ))}
          </div>
        </ClayCard>

        <ClayCard pad="md" className="flex flex-col gap-3">
          <h2 className="clay-title text-[15px] font-semibold">Največje vrzeli</h2>
          {gapBars.length === 0 ? (
            <p className="clay-muted text-[13px]">Ni zaznanih vrzeli.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {gapBars.map((g) => (
                <div key={g.key} className="flex items-center gap-3">
                  <span className="w-32 shrink-0 truncate text-[12px] font-medium">{g.label}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100">
                    <span
                      className="block h-full rounded-full"
                      style={{
                        width: `${Math.min(100, (g.gap / 40) * 100)}%`,
                        backgroundColor:
                          g.impact === 'high'
                            ? 'var(--clay-rose)'
                            : g.impact === 'medium'
                            ? 'var(--clay-peach)'
                            : 'var(--clay-butter)',
                      }}
                    />
                  </div>
                  <span className="w-12 shrink-0 text-right text-[12px] font-semibold tabular-nums">
                    −{formatScore(g.gap)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </ClayCard>
      </div>

      {/* ── COMPETITORS + POSITION MIX ── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ClayCard pad="md" className="flex flex-col gap-3">
          <h2 className="clay-title text-[15px] font-semibold">Konkurenčna lestvica</h2>
          {competitorBoard.length === 0 ? (
            <p className="clay-muted text-[13px]">Ni podatkov o konkurenci.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {competitorBoard.slice(0, 8).map((c) => (
                <Bar
                  key={c.name}
                  label={c.name}
                  value={c.shareOfModel}
                  max={maxLeader}
                  tone="var(--clay-sky)"
                  hint={c.bestPosition ? `Najboljša uvrstitev #${c.bestPosition}` : undefined}
                />
              ))}
            </div>
          )}
        </ClayCard>

        <ClayCard pad="md" className="flex flex-col gap-3">
          <h2 className="clay-title text-[15px] font-semibold">Porazdelitev uvrstitev</h2>
          <Donut
            data={positionMix.map((p, i) => ({
              label: p.label,
              value: p.value,
              color: POSITION_COLORS[i % POSITION_COLORS.length],
            }))}
          />
        </ClayCard>
      </div>

      {/* ── SOURCES + SPEND ── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ClayCard pad="md" className="flex flex-col gap-3">
          <h2 className="clay-title text-[15px] font-semibold">Najpogostejši viri</h2>
          {citedSources.length === 0 ? (
            <p className="clay-muted text-[13px]">Ni citiranih virov.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {citedSources.map((s) => (
                <Bar
                  key={s.domain}
                  label={s.domain}
                  value={s.count}
                  max={maxSource}
                  tone="var(--clay-mint)"
                  hint={s.category}
                />
              ))}
            </div>
          )}
        </ClayCard>

        <ClayCard pad="md" className="flex flex-col gap-3">
          <h2 className="clay-title text-[15px] font-semibold">Aktivnost po AI iskalnikih</h2>
          {engineActivity.length === 0 ? (
            <p className="clay-muted text-[13px]">Ni podatkov o iskalnikih.</p>
          ) : (
            <>
              <div className="flex flex-col gap-2">
                {engineActivity.map((s) => (
                  <Bar
                    key={s.engine}
                    label={s.label}
                    value={s.queries || 1}
                    max={maxQueries}
                    tone="var(--clay-peach)"
                    hint={`${formatNumber(s.queries)} poizvedb za ${s.label}`}
                  />
                ))}
              </div>
              <div className="clay-muted flex items-center justify-between border-t border-[rgba(16,24,40,0.08)] pt-2 text-[12px]">
                <span>Skupaj preverjanj</span>
                <span className="font-semibold tabular-nums text-emerald-600">
                  {formatNumber(engineActivity.reduce((s, x) => s + (x.queries || 0), 0))} vprašanj
                </span>
              </div>
            </>
          )}
        </ClayCard>
      </div>

      {/* ── TRUST + TECHNICAL ── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ClayCard pad="md" className="flex flex-col gap-3">
          <h2 className="clay-title text-[15px] font-semibold">Zaupanje</h2>
          {trust ? (
            <>
              <div className="flex items-baseline gap-2">
                <span className="clay-title text-2xl font-semibold tabular-nums">
                  {formatScore(trust.trustScore)}
                </span>
                <span className="clay-muted text-[12px]">/100</span>
              </div>
              <Donut
                data={[
                  { label: 'Pozitivno', value: trust.positive, color: 'var(--clay-mint)' },
                  { label: 'Nevtralno', value: trust.neutral, color: 'var(--clay-sky)' },
                  { label: 'Tveganje', value: trust.risk, color: 'var(--clay-rose)' },
                ]}
              />
              <div className="clay-muted text-[11px]">
                {formatNumber(trust.riskCount)} tveganih omemb · {formatNumber(trust.forumCitations)} forumskih
              </div>
            </>
          ) : (
            <p className="clay-muted text-[13px]">Ni podatkov o zaupanju.</p>
          )}
        </ClayCard>

        <ClayCard pad="md" className="flex flex-col gap-3">
          <h2 className="clay-title text-[15px] font-semibold">Tehnična revizija</h2>
          {technical ? (
            <>
              <div className="flex items-baseline gap-2">
                <span className="clay-title text-2xl font-semibold tabular-nums">
                  {formatScore(technical.overallScore)}
                </span>
                <ClayChip tone={gradeTone(technical.grade as any)} size="sm">
                  {technical.grade}
                </ClayChip>
              </div>
              <div className="flex flex-col gap-2">
                {technical.pillars.slice(0, 5).map((p) => (
                  <Bar key={p.id} label={p.title} value={p.score} tone="var(--clay-butter)" />
                ))}
              </div>
              <div className="clay-muted text-[11px]">
                {technical.botProbes.filter((b) => b.accessible).length} / {technical.botProbes.length}{' '}
                botov ima dostop
              </div>
            </>
          ) : (
            <p className="clay-muted text-[13px]">Ni tehničnih podatkov.</p>
          )}
        </ClayCard>
      </div>

      {/* ── DATA QUALITY ── */}
      <ClayCard pad="md" className="flex flex-col gap-3">
        <h2 className="clay-title text-[15px] font-semibold">Kakovost podatkov</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <div>
            <div className="clay-muted text-[11px] uppercase tracking-wide">Merljivih</div>
            <div className="clay-title text-lg font-semibold tabular-nums">
              {formatNumber(dataQuality.measurable)}
            </div>
          </div>
          <div>
            <div className="clay-muted text-[11px] uppercase tracking-wide">Neznanih</div>
            <div className="clay-title text-lg font-semibold tabular-nums">
              {formatNumber(dataQuality.unknown)}
            </div>
          </div>
          <div>
            <div className="clay-muted text-[11px] uppercase tracking-wide">Popolnost</div>
            <div className="clay-title text-lg font-semibold tabular-nums">
              {formatPercent(dataQuality.completeness)}
            </div>
          </div>
          <div>
            <div className="clay-muted text-[11px] uppercase tracking-wide">Zanesljivost</div>
            <div className="clay-title text-lg font-semibold tabular-nums">
              ±{formatScore(kpis.marginOfError)}
            </div>
          </div>
        </div>
        {dataQuality.enginesFailed.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-[rgba(16,24,40,0.08)] pt-2">
            <span className="clay-muted text-[11px]">Neuspešni motorji:</span>
            {dataQuality.enginesFailed.map((e) => (
              <ClayChip key={e} tone="rose" size="sm">
                {e}
              </ClayChip>
            ))}
          </div>
        )}
      </ClayCard>

      {/* ── COMPARE MODAL ── */}
      <AuditCompareModal
        isOpen={compareOpen}
        onClose={() => setCompareOpen(false)}
        baseAudit={compareA}
        compareAudit={compareB}
      />

      {/* ── EXECUTIVE PORTFOLIO REPORT MODAL ── */}
      <ExecutivePortfolioReportModal
        isOpen={portfolioReportOpen}
        onClose={() => setPortfolioReportOpen(false)}
        audits={companyAudits}
        company={company}
        agencySettings={agencySettings}
      />
    </div>
  );
}
