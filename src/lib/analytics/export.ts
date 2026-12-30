// ─── ANALYTICS EXPORT (CSV / EXCEL) ───
// High-fidelity data export engine for C-level executives, marketing teams,
// and SEO/GEO analysts. Formatted for seamless import into Microsoft Excel,
// Google Sheets, and PowerBI with full UTF-8 BOM encoding.

import type { GEOScoreResult, SupportedEngine } from '@/lib/types';
import { formatDateTime, gradeFromScore } from './format';
import { isExternalWebCitation } from './aggregate';
import { chargeCredits } from '@/lib/constants/credits';

/** RFC-4180 safe CSV cell escaping */
function escapeCsv(val: unknown): string {
  if (val == null) return '""';
  const str = String(val);
  if (str.includes('"') || str.includes(',') || str.includes(';') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return `"${str}"`;
}

/**
 * Exports an entire history of audits into a structured executive CSV summary.
 */
export function exportScanHistoryToCsv(
  audits: GEOScoreResult[],
  brandFilterName?: string,
): string {
  const headers = [
    'Datum in čas',
    'Znamka',
    'Domena',
    'Panoga',
    'Trg',
    'GEO Skupna Ocena (0-100)',
    'Razred (Grade)',
    'Delež Priporočil (SoM %)',
    'Stopnja Zmag (#1 %)',
    'Stopničke (Top 3 %)',
    'Pokritost Iskalnikov (%)',
    'Kakovost Citiranja (%)',
    'Tehnična Ocena (%)',
    'Neposredni Vir (%)',
    'Uporabljeni Modeli',
    'ChatGPT Uvrstitev',
    'Perplexity Uvrstitev',
    'Google Gemini Uvrstitev',
    'Microsoft Copilot Uvrstitev',
    'Anthropic Claude Uvrstitev',
    'Vodilni Konkurenti',
    'Glavni Zunanji Viri Citiranja',
    'Število Poizvedb',
    'Porabljeni Krediti',
    'Tip Revizije',
    'ID Revizije',
  ];

  const rows: string[] = [headers.map(escapeCsv).join(',')];

  // Sort audits newest to oldest
  const sorted = [...audits].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
  );

  for (const audit of sorted) {
    const score = Math.round(audit.geoScore);
    const som = Math.round(audit.shareOfModel ?? audit.citationRate ?? 0);
    const winRate =
      typeof audit.winRate === 'number'
        ? Math.round(audit.winRate)
        : som > 60
        ? 45
        : 15;
    const podiumRate =
      typeof audit.podiumRate === 'number'
        ? Math.round(audit.podiumRate)
        : Math.max(som, winRate);
    const coverage = Math.round(audit.engineCoverage ?? 0);
    const quality = Math.round(audit.citationQuality ?? 0);
    const techScore = Math.round(
      audit.technicalGeoScore ?? audit.technicalAudit?.overallScore ?? 75,
    );
    const sourceRate = Math.round(audit.sourceCitationRate ?? 0);

    // Engine positions
    const getEngineStatus = (eng: SupportedEngine) => {
      const obs = (audit.observations || []).filter((o) => o.engine === eng);
      if (!obs.length) return 'Ni testiran';
      const recommendedCount = obs.filter(
        (o) =>
          Boolean(
            o.aiJudgeResult?.isBrandRecommended ||
              o.cited ||
              (typeof o.position === 'number' && o.position <= 3),
          ),
      ).length;
      const positions = obs
        .map((o) => o.position ?? o.aiJudgeResult?.brandPosition)
        .filter((p): p is number => typeof p === 'number');
      const bestPos = positions.length ? Math.min(...positions) : null;
      const somPct = Math.round((recommendedCount / obs.length) * 100);

      if (bestPos === 1) return `Zmagovalec (#1) · ${somPct}% priporočil`;
      if (bestPos != null && bestPos <= 3) return `Top 3 (#${bestPos}) · ${somPct}% priporočil`;
      if (recommendedCount > 0) return `Omenjen (#${bestPos ?? '3+'}) · ${somPct}%`;
      return 'Ni priporočen (0%)';
    };

    // Competitors
    const competitors =
      audit.competitorLeaderboard && audit.competitorLeaderboard.length > 0
        ? audit.competitorLeaderboard
            .slice(0, 3)
            .map((c) => `${c.name} (${Math.round(c.shareOfModel)}%)`)
            .join('; ')
        : 'Brez zaznanih tekmecev';

    // Top external sources
    const topSources = (audit.topCitedSources || [])
      .filter((s) => isExternalWebCitation(s.domain))
      .slice(0, 3)
      .map((s) => `${s.domain} (${s.count}x)`)
      .join('; ') || 'Splošni spletni viri';

    const cleanDomain = (audit.targetUrl || '').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    const realCostUsd = Number((audit as any).totalCostUsd ?? (audit as any).spend?.totalCostUsd);
    const creditsUsed = Number.isFinite(realCostUsd) && realCostUsd > 0
      ? chargeCredits(realCostUsd)
      : audit.enginesUsed?.length ? Math.max(1, audit.enginesUsed.length) : 4;
    const isTechOnly =
      !audit.observations?.length ||
      audit.observations.every((o) => !o.text || o.status === 'empty');

    const row = [
      formatDateTime(audit.timestamp),
      audit.brandName || brandFilterName || 'Brez imena',
      cleanDomain,
      audit.industry || 'Storitve in trgovina',
      audit.metadata?.marketCountry || 'Slovenija (sl-SI)',
      score,
      audit.grade || gradeFromScore(score),
      `${som}%`,
      `${winRate}%`,
      `${podiumRate}%`,
      `${coverage}%`,
      `${quality}%`,
      `${techScore}%`,
      `${sourceRate}%`,
      (audit.enginesUsed || ['chatgpt', 'perplexity', 'gemini']).join('; '),
      getEngineStatus('chatgpt'),
      getEngineStatus('perplexity'),
      getEngineStatus('gemini'),
      getEngineStatus('copilot'),
      getEngineStatus('claude'),
      competitors,
      topSources,
      audit.observations?.length || 0,
      `${creditsUsed} kreditov`,
      isTechOnly ? 'Tehnični pregled' : 'Polna GEO analiza',
      audit.id,
    ];

    rows.push(row.map(escapeCsv).join(','));
  }

  return rows.join('\r\n');
}

/**
 * Exports granular observation queries of a single audit into CSV.
 */
export function exportObservationsToCsv(audit: GEOScoreResult): string {
  const headers = [
    'Poizvedba (Prompt)',
    'AI Iskalnik',
    'Namen Poizvedbe (Intent)',
    'Znamka Priporočena',
    'Uvrstitev (Pozicija)',
    'Citiran Vir Spletne Strani',
    'Zaznani Tekmeci',
    'Ocenjeno Zaupanje / Sentiment',
    'Povezave & Citirani Viri',
  ];

  const rows: string[] = [headers.map(escapeCsv).join(',')];

  for (const obs of audit.observations || []) {
    const isRec = Boolean(
      obs.aiJudgeResult?.isBrandRecommended ||
        obs.cited ||
        (typeof obs.position === 'number' && obs.position <= 3),
    );
    const pos = obs.position ?? obs.aiJudgeResult?.brandPosition ?? 'Ni na stopničkah';
    const hasSource = Boolean(obs.isSourceCitation || obs.aiJudgeResult?.isSourceCitation);

    const competitors = (obs.competitorsFound || obs.aiJudgeResult?.competitors || [])
      .map((c) => c.name)
      .join('; ');

    const sources = (obs.citedSources || obs.aiJudgeResult?.citedSources || (obs.aiJudgeResult as any)?.citations || [])
      .map((c) => (typeof c === 'string' ? c : (c as any).url || (c as any).domain || ''))
      .filter((c) => Boolean(c) && isExternalWebCitation(c))
      .join('; ');

    const row = [
      obs.promptText,
      obs.engine,
      obs.intent || 'Nakupno / Primerjalno',
      isRec ? 'DA' : 'NE',
      pos,
      hasSource ? 'DA' : 'NE',
      competitors || '—',
      obs.aiJudgeResult?.sentiment || 'Nevtralno',
      sources || '—',
    ];

    rows.push(row.map(escapeCsv).join(','));
  }

  return rows.join('\r\n');
}

/**
 * Downloads a string as a CSV file with Excel UTF-8 BOM so Microsoft Excel
 * immediately parses characters cleanly without mojibake.
 */
export function downloadCsvFile(filename: string, csvContent: string): void {
  // UTF-8 Byte Order Mark (\uFEFF)
  const bom = '\uFEFF';
  const blob = new Blob([bom + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
