// ─── AGGREGATE ANALYTICS ───
// Pure selector functions (no React). Every dashboard chart reads from here,
// so the shape of the data is defined in exactly one place.
//
// Two entry points:
//   buildAgencyOverview(audits, companies)  → the "all clients" command center
//   buildBrandOverview(audit, history, company) → a single client's dashboard

import type {
  GEOScoreResult,
  CompanyProfile,
  CategoryKey,
  SupportedEngine,
  CitationSourceCategory,
} from '@/lib/types';
import { CATEGORY_ORDER, categoryLabel, categoryPillar } from './categories';
import { mean, gradeFromScore, safeDiv, type Grade } from './format';

// ─── OUTPUT TYPES ───

export interface ClientSummary {
  companyId: string;
  name: string;
  domain: string;
  industry: string;
  /** Latest GEO score, or null if never scanned. */
  latestScore: number | null;
  previousScore: number | null;
  /** latestScore − previousScore. */
  delta: number | null;
  grade: Grade;
  scanCount: number;
  lastScanAt: string | null;
  /** Score history, oldest → newest (for sparklines). */
  history: number[];
  /** 1-based rank by latest score. */
  rank: number;
  /** Days since last scan; null if never scanned. */
  daysSinceScan: number | null;
  /** True if the latest scan was purely technical without AI search evaluations. */
  isTechnicalOnly: boolean;
  scanType: 'full' | 'technical_only' | 'unscanned';
}

/** Check if an audit was purely technical on-page check without AI search engine queries. */
export function isTechnicalOnlyScan(audit: GEOScoreResult | null | undefined): boolean {
  if (!audit) return false;
  const measurable = audit.measurableObservations ?? 0;
  if (measurable === 0) return true;

  const obs = Array.isArray(audit.observations) ? audit.observations : [];
  if (obs.length === 0) return true;

  const hasLiveAiResponses = obs.some(
    (o) => (o.text && o.text.trim().length > 0 && o.status !== 'empty') || (o.confidence ?? 0) > 0,
  );
  return !hasLiveAiResponses;
}

/** Check if an audit record originates from the automatic periodic monitoring engine. */
export function isMonitoringScan(audit: GEOScoreResult | null | undefined): boolean {
  if (!audit) return false;
  return audit.isMonitoring === true || audit.scanType === 'monitoring' || Boolean(audit.id?.startsWith('mon_'));
}

export const EXCLUDED_CITATION_DOMAINS = new Set([
  'vertexaisearch.cloud.google.com',
  'googleapis.com',
  'googleusercontent.com',
  'gstatic.com',
  'google.com',
  'www.google.com',
  'google.si',
  'www.google.si',
  'bing.com',
  'www.bing.com',
  'duckduckgo.com',
  'search.yahoo.com',
  'openai.com',
  'api.openai.com',
  'chatgpt.com',
  'anthropic.com',
  'claude.ai',
  'perplexity.ai',
  'localhost',
  '127.0.0.1',
]);

/**
 * Validates that a cited domain or URL is a genuine third-party web publisher
 * and not an internal AI search / grounding proxy infrastructure domain,
 * nor a markdown footnote index like [1], [3], [13], (1), or invalid non-domain token.
 */
export function isExternalWebCitation(domainOrUrl?: string | null): boolean {
  if (!domainOrUrl || typeof domainOrUrl !== 'string') return false;

  // 1. Strip whitespace and enclosing brackets, parentheses, braces, quotes, angle brackets
  let d = domainOrUrl
    .toLowerCase()
    .trim()
    .replace(/^[\[\(\{"'<\s]+|[\]\)\}"'>\s]+$/g, '')
    .trim();

  // 2. Reject numeric footnote indexes (e.g. "1", "13", "[1]", "[13]") or placeholder tokens
  if (!d || d.length < 4) return false;
  if (/^\d+$/.test(d)) return false;
  if (/^(ref|source|vir|viri|note|footnote|cit|citation)[\-_]?\d*$/i.test(d)) return false;
  if (d === 'undefined' || d === 'null' || d === 'none' || d === 'n/a') return false;

  // 3. Strip protocol, www, path, query, fragment, port
  d = d
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0]
    .split('?')[0]
    .split('#')[0]
    .split(':')[0]
    .trim();

  // Strip trailing punctuation like dot or comma that might have been at the end of a sentence
  d = d.replace(/[\.,;:!\?]+$/, '').trim();

  if (!d || d.length < 4) return false;
  if (/^\d+$/.test(d)) return false;

  // 4. Must contain at least one dot separating hostname and TLD
  if (!d.includes('.')) return false;

  // 5. Must strictly match a valid domain name format:
  // e.g. "sub.example.com", "example.si"
  // TLD must be alphabetic and at least 2 characters long
  const domainPattern = /^[a-z0-9](?:[a-z0-9\-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9\-]{0,61}[a-z0-9])?)*\.[a-z]{2,}$/i;
  if (!domainPattern.test(d)) {
    return false;
  }

  // 6. Check explicit blocklist
  if (EXCLUDED_CITATION_DOMAINS.has(d)) return false;

  // 7. Filter out internal AI grounding, Google Cloud proxy, and AI company hostnames
  if (
    d.includes('vertexaisearch') ||
    d.includes('googleapis.com') ||
    d.includes('googleusercontent.com') ||
    d.includes('gstatic.com') ||
    d.endsWith('.google.com') ||
    d === 'google.com' ||
    /^google\.[a-z.]{2,}$/.test(d) ||
    d.includes('.google.') ||
    d === 'bing.com' ||
    d.endsWith('.bing.com') ||
    d === 'duckduckgo.com' ||
    d.includes('openai.com') ||
    d.includes('chatgpt.com') ||
    d.includes('anthropic.com') ||
    d.includes('claude.ai') ||
    d.includes('perplexity.ai') ||
    d.includes('localhost')
  ) {
    return false;
  }

  return true;
}

/**
 * Normalizes a valid external citation domain or URL to a clean domain string (e.g. "ikea.com").
 * Returns null if the domain/URL is invalid or excluded.
 */
export function cleanCitationDomain(domainOrUrl?: string | null): string | null {
  if (!isExternalWebCitation(domainOrUrl)) return null;
  return domainOrUrl!
    .toLowerCase()
    .trim()
    .replace(/^[\[\(\{"'<\s]+|[\]\)\}"'>\s]+$/g, '')
    .trim()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0]
    .split('?')[0]
    .split('#')[0]
    .split(':')[0]
    .replace(/[\.,;:!\?]+$/, '')
    .trim();
}

export interface AgencyKpis {
  clients: number;
  totalScans: number;
  avgScore: number;
  topPerformer: { name: string; score: number } | null;
  spendMtd: number;
  scansThisWeek: number;
  /** Clients that have never been scanned. */
  unscannedClients: number;
}

export interface AttentionItem {
  companyId: string;
  name: string;
  reason: string;
  severity: 'high' | 'medium';
}

export interface AgencyOverview {
  kpis: AgencyKpis;
  clients: ClientSummary[];
  leaderboard: { companyId: string; name: string; score: number }[];
  /** Agency-wide average score over time. */
  scoreTrend: { date: string; label: string; avgScore: number; scans: number }[];
  /** Scan counts per day, for the activity calendar. */
  activity: { date: string; count: number }[];
  gradeDistribution: { grade: Grade; count: number }[];
  attention: AttentionItem[];
  /** Aggregate engine coverage across all latest audits. */
  engineCoverage: { engine: SupportedEngine; count: number }[];
  /** Aggregate category averages across all latest audits. */
  categoryAverages: { key: CategoryKey; label: string; score: number; pillar: string }[];
}

// ─── HELPERS ───

function ts(a: GEOScoreResult): number {
  const t = new Date(a.timestamp).getTime();
  return Number.isFinite(t) ? t : 0;
}

function daysBetween(iso: string | null, now = Date.now()): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return null;
  return Math.floor((now - t) / 86_400_000);
}

function dayKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

/** Resolve which company an audit belongs to (companyId, else name/domain match). */
function resolveCompanyId(
  audit: GEOScoreResult,
  companies: CompanyProfile[],
): string | null {
  if (audit.companyId) return audit.companyId;
  const byName = companies.find(
    (c) => c.name.toLowerCase() === (audit.brandName ?? '').toLowerCase(),
  );
  if (byName) return byName.id;
  const byDomain = companies.find(
    (c) => c.domain && audit.targetUrl?.includes(c.domain),
  );
  return byDomain?.id ?? null;
}

/** Group audits by resolved company id. */
function groupByCompany(
  audits: GEOScoreResult[],
  companies: CompanyProfile[],
): Map<string, GEOScoreResult[]> {
  const map = new Map<string, GEOScoreResult[]>();
  for (const a of audits) {
    const id = resolveCompanyId(a, companies);
    if (!id) continue;
    const list = map.get(id) ?? [];
    list.push(a);
    map.set(id, list);
  }
  for (const list of map.values()) list.sort((x, y) => ts(x) - ts(y));
  return map;
}

// ─── AGENCY OVERVIEW ───

export function buildAgencyOverview(
  audits: GEOScoreResult[],
  companies: CompanyProfile[],
): AgencyOverview {
  const now = Date.now();
  const grouped = groupByCompany(audits, companies);

  // ── Per-client summaries ──
  const clients: ClientSummary[] = companies.map((c) => {
    const list = grouped.get(c.id) ?? [];
    const history = list.map((a) => a.geoScore);
    const latest = list.length ? list[list.length - 1] : null;
    const previous = list.length > 1 ? list[list.length - 2] : null;
    const latestScore = latest ? latest.geoScore : null;
    const previousScore = previous ? previous.geoScore : null;

    const isTechnicalOnly = latest ? isTechnicalOnlyScan(latest) : false;
    const scanType: 'full' | 'technical_only' | 'unscanned' = !latest
      ? 'unscanned'
      : isTechnicalOnly
      ? 'technical_only'
      : 'full';

    return {
      companyId: c.id,
      name: c.name,
      domain: c.domain,
      industry: c.industry,
      latestScore,
      previousScore,
      delta:
        latestScore != null && previousScore != null
          ? latestScore - previousScore
          : null,
      grade: gradeFromScore(latestScore),
      scanCount: list.length,
      lastScanAt: latest ? latest.timestamp : null,
      history,
      rank: 0,
      daysSinceScan: latest ? daysBetween(latest.timestamp, now) : null,
      isTechnicalOnly,
      scanType,
    };
  });

  // Rank: Full AI scans rank first by score. Technical-only scans rank below full scans,
  // and unscanned clients sink to the bottom.
  const ranked = [...clients].sort((a, b) => {
    // Unscanned always at bottom
    if (a.latestScore == null && b.latestScore == null) return 0;
    if (a.latestScore == null) return 1;
    if (b.latestScore == null) return -1;

    // Full AI scans prioritized over technical-only scans
    if (!a.isTechnicalOnly && b.isTechnicalOnly) return -1;
    if (a.isTechnicalOnly && !b.isTechnicalOnly) return 1;

    // Within same group, sort by latest score descending
    return (b.latestScore ?? -1) - (a.latestScore ?? -1);
  });

  let fullRank = 1;
  ranked.forEach((c) => {
    if (!c.isTechnicalOnly && c.latestScore != null) {
      c.rank = fullRank++;
    } else {
      c.rank = 0;
    }
  });

  // ── KPIs ──
  const scored = clients.filter((c) => c.latestScore != null);
  const avgScore = mean(scored.map((c) => c.latestScore as number));
  const top = ranked.find((c) => !c.isTechnicalOnly && c.latestScore != null) ?? null;

  const weekAgo = now - 7 * 86_400_000;
  const scansThisWeek = audits.filter((a) => ts(a) >= weekAgo).length;

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const spendMtd = audits
    .filter((a) => ts(a) >= monthStart.getTime())
    .reduce((s, a) => s + (a.spendTracking?.totalCostUsd ?? 0), 0);

  const kpis: AgencyKpis = {
    clients: companies.length,
    totalScans: audits.length,
    avgScore,
    topPerformer: top && top.latestScore != null
      ? { name: top.name, score: top.latestScore }
      : null,
    spendMtd,
    scansThisWeek,
    unscannedClients: clients.filter((c) => c.scanCount === 0).length,
  };

  // ── Leaderboard (full AI scored clients only) ──
  const leaderboard = ranked
    .filter((c) => !c.isTechnicalOnly && c.latestScore != null)
    .map((c) => ({ companyId: c.companyId, name: c.name, score: c.latestScore as number }));

  // ── Agency score trend (average per day that had scans) ──
  const byDay = new Map<string, number[]>();
  for (const a of audits) {
    const k = dayKey(a.timestamp);
    if (!k) continue;
    const arr = byDay.get(k) ?? [];
    arr.push(a.geoScore);
    byDay.set(k, arr);
  }
  const scoreTrend = [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, scores]) => ({
      date,
      label: date.slice(8) + '. ' + date.slice(5, 7) + '.',
      avgScore: mean(scores),
      scans: scores.length,
    }));

  // ── Activity calendar ──
  const activity = [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, scores]) => ({ date, count: scores.length }));

  // ── Grade distribution ──
  const gradeCounts: Record<Grade, number> = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  for (const c of scored) gradeCounts[c.grade] += 1;
  const gradeDistribution = (['A', 'B', 'C', 'D', 'F'] as Grade[]).map((grade) => ({
    grade,
    count: gradeCounts[grade],
  }));

  // ── Attention needed ──
  const attention: AttentionItem[] = [];
  for (const c of clients) {
    if (c.scanCount === 0) {
      attention.push({
        companyId: c.companyId,
        name: c.name,
        reason: 'Še ni bilo skenirano',
        severity: 'medium',
      });
      continue;
    }
    if (c.delta != null && c.delta <= -2) {
      attention.push({
        companyId: c.companyId,
        name: c.name,
        reason: `Ocena padla za ${Math.abs(c.delta).toFixed(1)}`,
        severity: 'high',
      });
      continue;
    }
    if (c.daysSinceScan != null && c.daysSinceScan > 30) {
      attention.push({
        companyId: c.companyId,
        name: c.name,
        reason: `Zadnje skeniranje pred ${c.daysSinceScan} dnevi`,
        severity: 'medium',
      });
    }
  }
  attention.sort((a, b) => (a.severity === 'high' ? -1 : 1) - (b.severity === 'high' ? -1 : 1));

  // ── Aggregate engine coverage (latest audit per client) ──
  const latestAudits = [...grouped.values()]
    .map((list) => list[list.length - 1])
    .filter(Boolean);
  const engineCounts = new Map<SupportedEngine, number>();
  for (const a of latestAudits) {
    for (const e of a.enginesUsed ?? []) {
      engineCounts.set(e as SupportedEngine, (engineCounts.get(e as SupportedEngine) ?? 0) + 1);
    }
  }
  const engineCoverage = [...engineCounts.entries()]
    .map(([engine, count]) => ({ engine, count }))
    .sort((a, b) => b.count - a.count);

  // ── Aggregate category averages (latest audit per client) ──
  const categoryAverages = CATEGORY_ORDER.map((key) => {
    const scores = latestAudits
      .map((a) => a.categoryScores?.[key])
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    return {
      key,
      label: categoryLabel(key),
      score: mean(scores),
      pillar: categoryPillar(key).label,
    };
  });

  return {
    kpis,
    clients: ranked,
    leaderboard,
    scoreTrend,
    activity,
    gradeDistribution,
    attention,
    engineCoverage,
    categoryAverages,
  };
}

// ─── BRAND OVERVIEW ───

export interface BrandOverview {
  kpis: {
    geoScore: number;
    delta: number | null;
    citationRate: number;
    engineCoverage: number;
    shareOfModel: number;
    winRate: number;
    podiumRate: number;
    competitiveStanding: number;
    citationQuality: number;
    sourceCitationRate: number;
    confidence: number;
    marginOfError: number;
  };
  scoreTrend: { date: string; label: string; geoScore: number; citationRate: number; engineCoverage: number }[];
  categoryRadar: { key: CategoryKey; label: string; score: number; benchmark: number }[];
  categoryBars: { key: CategoryKey; label: string; score: number; pillar: string; tone: string }[];
  gapBars: { key: CategoryKey; label: string; gap: number; impact: string }[];
  competitorBoard: { name: string; shareOfModel: number; bestPosition: number | null; count: number }[];
  positionMix: { label: string; value: number }[];
  citedSources: { domain: string; count: number; category: CitationSourceCategory }[];
  sourceCategoryMix: { label: string; value: number }[];
  spendBreakdown: { engine: string; costUsd: number; tokens: number; queries: number }[];
  engineCoverage: { engine: SupportedEngine; count: number }[];
  trust: {
    trustScore: number;
    positive: number;
    neutral: number;
    risk: number;
    riskCount: number;
    forumCitations: number;
  } | null;
  factCheck: {
    accuracyScore: number;
    verified: number;
    unverified: number;
    hallucinations: number;
    total: number;
  } | null;
  technical: {
    overallScore: number;
    grade: string;
    pillars: { id: string; title: string; score: number; weight: number; status: string }[];
    botProbes: { botName: string; accessible: boolean; blocked: boolean; latencyMs: number }[];
    ragCleanRatio: number;
    factDensityRatio: number;
    directAnswerRatio: number;
  } | null;
  dataQuality: {
    measurable: number;
    unknown: number;
    completeness: number;
    enginesFailed: string[];
  };
  isTechnicalOnly: boolean;
}

export function buildBrandOverview(
  audit: GEOScoreResult | null,
  history: GEOScoreResult[],
  _company?: CompanyProfile | null,
): BrandOverview | null {
  if (!audit) return null;

  const sorted = [...history].sort((a, b) => ts(a) - ts(b));
  const prev = sorted.length > 1 ? sorted[sorted.length - 2] : null;

  const scoreTrend = sorted.map((a) => ({
    date: a.timestamp,
    label: new Date(a.timestamp).toLocaleDateString('sl-SI', {
      day: 'numeric',
      month: 'numeric',
    }),
    geoScore: a.geoScore,
    citationRate: a.citationRate,
    engineCoverage: a.engineCoverage ?? 0,
  }));

  const categoryRadar = CATEGORY_ORDER.map((key) => {
    const score = audit.categoryScores?.[key] ?? 0;
    const gap = audit.gaps?.find((g) => g.category === key);
    return {
      key,
      label: categoryLabel(key),
      score,
      benchmark: gap?.benchmarkScore ?? 70,
    };
  });

  const categoryBars = CATEGORY_ORDER.map((key) => {
    const pillar = categoryPillar(key);
    return {
      key,
      label: categoryLabel(key),
      score: audit.categoryScores?.[key] ?? 0,
      pillar: pillar.label,
      tone: pillar.tone,
    };
  }).sort((a, b) => b.score - a.score);

  const gapBars = (audit.gaps ?? [])
    .slice()
    .sort((a, b) => b.gapSize - a.gapSize)
    .slice(0, 8)
    .map((g) => ({
      key: g.category,
      label: categoryLabel(g.category),
      gap: g.gapSize,
      impact: g.potentialImpact,
    }));

  const competitorBoard = (audit.competitorLeaderboard ?? [])
    .slice()
    .sort((a, b) => b.shareOfModel - a.shareOfModel)
    .map((c) => ({
      name: c.name,
      shareOfModel: c.shareOfModel,
      bestPosition: c.bestPosition,
      count: c.count,
    }));

  // Position mix from the brand's own positions across observations.
  const positions = (audit.observations ?? [])
    .map((o) => o.position)
    .filter((p): p is number => typeof p === 'number' && p > 0);
  const positionMix = [
    { label: '#1', value: positions.filter((p) => p === 1).length },
    { label: '#2–3', value: positions.filter((p) => p >= 2 && p <= 3).length },
    { label: '#4+', value: positions.filter((p) => p >= 4).length },
  ];

  const domainCountMap = new Map<string, { count: number; category: CitationSourceCategory }>();
  for (const s of audit.topCitedSources ?? []) {
    const clean = cleanCitationDomain(s.domain);
    if (!clean) continue;
    const existing = domainCountMap.get(clean);
    if (existing) {
      existing.count += s.count;
    } else {
      domainCountMap.set(clean, { count: s.count, category: s.category });
    }
  }

  const citedSources = [...domainCountMap.entries()]
    .map(([domain, data]) => ({ domain, count: data.count, category: data.category }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const sourceCatMap = new Map<CitationSourceCategory, number>();
  for (const s of citedSources) {
    sourceCatMap.set(s.category, (sourceCatMap.get(s.category) ?? 0) + s.count);
  }
  const sourceCategoryMix = [...sourceCatMap.entries()].map(([cat, value]) => ({
    label: cat,
    value,
  }));

  const spendBreakdown = (audit.spendTracking?.breakdown ?? []).map((b) => ({
    engine: b.engine,
    costUsd: b.costUsd,
    tokens: b.tokensIn + b.tokensOut,
    queries: b.queriesCount,
  }));

  const engineCounts = new Map<SupportedEngine, number>();
  for (const o of audit.observations ?? []) {
    engineCounts.set(o.engine, (engineCounts.get(o.engine) ?? 0) + 1);
  }
  const engineCoverage = [...engineCounts.entries()]
    .map(([engine, count]) => ({ engine, count }))
    .sort((a, b) => b.count - a.count);

  const tm = audit.trustMetrics;
  const fc = audit.factCheckReport;
  const ta = audit.technicalAudit;

  return {
    isTechnicalOnly: isTechnicalOnlyScan(audit),
    kpis: {
      geoScore: audit.geoScore,
      delta: prev ? audit.geoScore - prev.geoScore : null,
      citationRate: audit.citationRate,
      engineCoverage: audit.engineCoverage,
      shareOfModel: audit.shareOfModel,
      winRate: audit.winRate ?? 0,
      podiumRate: audit.podiumRate ?? 0,
      competitiveStanding: audit.competitiveStanding,
      citationQuality: audit.citationQuality,
      sourceCitationRate: audit.sourceCitationRate,
      confidence: audit.confidence,
      marginOfError: audit.marginOfError,
    },
    scoreTrend,
    categoryRadar,
    categoryBars,
    gapBars,
    competitorBoard,
    positionMix,
    citedSources,
    sourceCategoryMix,
    spendBreakdown,
    engineCoverage,
    trust: tm
      ? {
          trustScore: tm.trustScore,
          positive: tm.positiveSentimentPercent,
          neutral: tm.neutralSentimentPercent,
          risk: tm.riskSentimentPercent,
          riskCount: tm.riskCount,
          forumCitations: tm.forumCitationCount,
        }
      : null,
    factCheck: fc
      ? {
          accuracyScore: fc.accuracyScore,
          verified: fc.verifiedCount,
          unverified: fc.unverifiedCount,
          hallucinations: fc.hallucinationCount,
          total: fc.totalAudited,
        }
      : null,
    technical: ta
      ? {
          overallScore: ta.overallScore,
          grade: ta.grade,
          pillars: ta.pillars.map((p) => ({
            id: p.id,
            title: p.title,
            score: p.score,
            weight: p.weight,
            status: p.status,
          })),
          botProbes: ta.botProbes.map((b) => ({
            botName: b.botName,
            accessible: b.isAccessible,
            blocked: b.isBlockedByWaf,
            latencyMs: b.latencyMs,
          })),
          ragCleanRatio: ta.ragCleanRatio,
          factDensityRatio: ta.factDensityRatio,
          directAnswerRatio: ta.directAnswerRatio,
        }
      : null,
    dataQuality: {
      measurable: audit.measurableObservations ?? 0,
      unknown: audit.unknownObservations ?? 0,
      completeness: audit.scoreCompleteness ?? 0,
      enginesFailed: audit.enginesFailed ?? [],
    },
  };
}

// ─── SMALL SHARED SELECTORS ───

/** Latest audit per company, keyed by company id. */
export function latestAuditByCompany(
  audits: GEOScoreResult[],
  companies: CompanyProfile[],
): Map<string, GEOScoreResult> {
  const grouped = groupByCompany(audits, companies);
  const out = new Map<string, GEOScoreResult>();
  for (const [id, list] of grouped) {
    if (list.length) out.set(id, list[list.length - 1]);
  }
  return out;
}

/** All audits for one company, oldest → newest. */
export function auditsForCompany(
  audits: GEOScoreResult[],
  companyId: string,
): GEOScoreResult[] {
  return audits
    .filter((a) => a.companyId === companyId)
    .sort((a, b) => ts(a) - ts(b));
}

export { safeDiv };
