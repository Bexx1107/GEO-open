'use client';

import React, { useMemo } from 'react';
import {
  TrendingUp,
  Crosshair,
  Target,
  Layers,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { GEOScoreResult } from '@/lib/types';
import { isTechnicalOnlyScan } from '@/lib/analytics/aggregate';
import {
  RadarChart,
  HorizontalBarChart,
  DonutChart,
  LineChart,
  SectionHeader,
  EmptyState,
  type DonutSegment,
} from '@/components/ui';
import {
  CHART_COLORS,
  engineColor,
} from '@/lib/chart-theme';

interface OverviewDashboardProps {
  audit: GEOScoreResult;
  /** Prior audits for the same brand — powers the score-over-time trend. */
  history?: GEOScoreResult[];
}

/**
 * Overview — the headline executive summary. Score trend,
 * engine distribution, category radar + top gaps.
 * Detailed diagnostics (category bars, competition, sources/spend,
 * data quality) live in the Matrika and Odgovori tabs.
 */
export function OverviewDashboard({ audit, history = [] }: OverviewDashboardProps) {
  // ─── Score trend ───
  const trendData = useMemo(() => {
    const series = [...history]
      .filter((h) => h.brandName === audit.brandName)
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
      .slice(-12);
    const list = series.length > 0 ? series : [audit];
    const dayCounts = new Map<string, number>();
    for (const item of list) {
      const dayKey = new Date(item.timestamp).toLocaleDateString('sl-SI', {
        day: '2-digit',
        month: '2-digit',
      });
      dayCounts.set(dayKey, (dayCounts.get(dayKey) || 0) + 1);
    }
    return list.map((h) => {
      const dt = new Date(h.timestamp);
      const dayKey = dt.toLocaleDateString('sl-SI', {
        day: '2-digit',
        month: '2-digit',
      });
      const label =
        (dayCounts.get(dayKey) || 0) > 1
          ? `${dayKey} · ${dt.toLocaleTimeString('sl-SI', { hour: '2-digit', minute: '2-digit' })}`
          : dayKey;
      return {
        date: label,
        geo: Math.round(h.geoScore),
        citation: Math.round(h.citationRate),
        coverage: Math.round(h.engineCoverage),
      };
    });
  }, [audit, history]);

  const isTech = isTechnicalOnlyScan(audit);

  // ─── Categories ───
  const radarAxes = (audit.categories || [])
    .filter((c) => !isTech || (c.key !== 'competitive_geo' && c.key !== 'intl_ai_ecosystem'))
    .map((c) => ({
      label: c.label.replace(/\s*\([^)]*\)/g, '').trim(),
      value: c.score,
      benchmark: c.benchmark,
    }));

  const topGaps = [...(audit.gaps || [])]
    .filter((g) => !isTech || (g.category !== 'competitive_geo' && g.category !== 'intl_ai_ecosystem'))
    .sort((a, b) => b.gapSize - a.gapSize)
    .slice(0, 6)
    .map((g) => {
      const cat = (audit.categories || []).find((c) => c.key === g.category);
      const rawLabel = cat?.label || g.category;
      return {
        label: rawLabel.replace(/\s*\([^)]*\)/g, '').trim(),
        value: g.currentScore,
        secondary: g.benchmarkScore,
        hint: `Vrzel ${g.gapSize} točk · vpliv ${g.potentialImpact}`,
      };
    });

  // ─── Query outcome breakdown ───
  const { outcomeSegments, engineStats, totalObservations, recCount } = useMemo(() => {
    let recommended = 0;
    let mentionedOnly = 0;
    let notMentioned = 0;
    const engineMap: Record<string, { total: number; rec: number }> = {};

    const obsList = audit.observations || [];
    obsList.forEach((o) => {
      const e = (o as any).engine || 'unknown';
      if (!engineMap[e]) {
        engineMap[e] = { total: 0, rec: 0 };
      }
      engineMap[e].total += 1;

      const isRec = Boolean(
        o.aiJudgeResult?.isBrandRecommended ||
        o.cited ||
        (typeof o.position === 'number' && o.position <= 3)
      );
      const isMentioned = Boolean(
        isRec ||
        o.isBrandMentioned ||
        o.aiJudgeResult?.isBrandMentioned ||
        (typeof o.position === 'number' && o.position > 0)
      );

      if (isRec) {
        recommended += 1;
        engineMap[e].rec += 1;
      } else if (isMentioned) {
        mentionedOnly += 1;
      } else {
        notMentioned += 1;
      }
    });

    const segments: DonutSegment[] = [];
    if (recommended > 0) {
      segments.push({
        label: 'Priporočena (#1–#3)',
        value: recommended,
        color: '#10b981',
      });
    }
    if (mentionedOnly > 0) {
      segments.push({
        label: 'Nevtralna omemba',
        value: mentionedOnly,
        color: '#3b82f6',
      });
    }
    if (notMentioned > 0) {
      segments.push({
        label: 'Ni priporočeno',
        value: notMentioned,
        color: '#94a3b8',
      });
    }

    return {
      outcomeSegments: segments,
      engineStats: Object.entries(engineMap).map(([eng, stats]) => ({
        engine: eng,
        total: stats.total,
        rec: stats.rec,
        pct: stats.total > 0 ? Math.round((stats.rec / stats.total) * 100) : 0,
        color: engineColor(eng),
      })),
      totalObservations: obsList.length,
      recCount: recommended,
    };
  }, [audit]);

  return (
    <div className="space-y-5">
      {/* ─── Row 1: Trend + engine coverage ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 surface-card rounded-2xl border border-zinc-200/80 shadow-2xs p-4 sm:p-5 flex flex-col">
          <SectionHeader
            title="Trend ocene skozi čas"
            subtitle="GEO ocena, stopnja citiranja in pokritost motorjev"
            icon={<TrendingUp className="w-4 h-4" />}
            meta={`${trendData.length} meritev`}
          />
          <div className="mt-4 flex-1 min-h-[240px]">
            {trendData.length >= 2 ? (
              <LineChart
                data={trendData}
                xKey="date"
                height="100%"
                domain={[0, 100]}
                valueSuffix="%"
                series={[
                  { key: 'geo', label: 'GEO ocena', color: CHART_COLORS.primary },
                  { key: 'citation', label: 'Pogostost omemb', color: CHART_COLORS.positive },
                  { key: 'coverage', label: 'Pokritost modelov', color: '#64748b', dashed: true, strokeWidth: 1.5 },
                ]}
              />
            ) : (
              <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-zinc-200 bg-zinc-50/50 text-center">
                <TrendingUp className="h-8 w-8 text-zinc-300" />
                <div>
                  <p className="text-sm font-semibold text-zinc-700">
                    Trend še ni na voljo
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-zinc-500">
                    Za prikaz trenda skozi čas potrebujete vsaj dve meritvi.
                    Trenutna GEO ocena: <strong>{Math.round(audit.geoScore)}/100</strong>.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="surface-card rounded-2xl border border-zinc-200/80 shadow-2xs p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <SectionHeader
              title="Izid vprašanj v iskalnikih"
              subtitle="Rezultati testiranih poizvedb v AI modelih"
              icon={<Layers className="w-4 h-4" />}
            />
            {isTech ? (
              <div className="my-6 text-center space-y-2.5">
                <div className="w-10 h-10 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mx-auto">
                  <Sparkles className="w-5 h-5" />
                </div>
                <h4 className="text-xs font-bold text-zinc-900">
                  AI poizvedbe niso bile izvedene
                </h4>
                <p className="text-xs text-zinc-500 max-w-xs mx-auto leading-relaxed">
                  Ta pregled je bil izveden kot <strong>brezplačni tehnični pregled ($0)</strong>. Za neposredno testiranje priporočil v ChatGPT, Perplexity, Gemini in Copilot zaženite celovito analizo.
                </p>
              </div>
            ) : (
              <div className="mt-4">
                {outcomeSegments.length > 0 ? (
                  <DonutChart
                    segments={outcomeSegments}
                    size={130}
                    centerValue={
                      totalObservations > 0
                        ? `${Math.round((recCount / totalObservations) * 100)}%`
                        : '0%'
                    }
                    centerLabel="priporočeno"
                    centerSub={`${recCount} / ${totalObservations}`}
                  />
                ) : (
                  <EmptyState title="Ni podatkov o iskalnikih" />
                )}
              </div>
            )}
          </div>

          {/* Engine quick badges */}
          {!isTech && engineStats.length > 0 && (
            <div className="mt-4 pt-3 border-t border-zinc-100 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] uppercase font-bold tracking-wider text-zinc-400 mr-1">
                Po modelih:
              </span>
              {engineStats.map((st) => (
                <span
                  key={st.engine}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-zinc-50 border border-zinc-200/70 text-zinc-700"
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: st.color }}
                  />
                  <span>{({ chatgpt: 'ChatGPT', gemini: 'Gemini', perplexity: 'Perplexity', copilot: 'Copilot', claude: 'Claude', google_aio: 'Google AIO', google_aimode: 'Google AI Mode' } as Record<string, string>)[st.engine] || st.engine}:</span>
                  <span className="font-semibold text-zinc-900">{st.rec}/{st.total}</span>
                  <span className="text-[10px] text-zinc-400">({st.pct}%)</span>
                </span>
              ))}
            </div>
          )}

          {isTech ? (
            <div className="pt-3 border-t border-zinc-100 flex items-center justify-center">
              <span className="text-[11px] font-semibold text-purple-700 bg-purple-50 px-2.5 py-1 rounded-full">
                🛠️ Brezplačni tehnični pregled
              </span>
            </div>
          ) : (
            (audit.enginesFailed?.length || 0) > 0 && (
              <div className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200/70 p-2.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 mt-0.5 shrink-0" />
                <span className="text-[11px] text-amber-800">
                  Neuspešni iskalniki: {audit.enginesFailed.join(', ')}
                </span>
              </div>
            )
          )}
        </div>
      </div>

      {/* ─── Row 3: Radar + gaps ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="surface-card rounded-2xl border border-zinc-200/80 shadow-2xs p-4 sm:p-5">
          <SectionHeader
            title="16 GEO kategorij"
            subtitle="Trenutna ocena vs. ciljna vrednost"
            icon={<Crosshair className="w-4 h-4" />}
          />
          <div className="mt-4 flex justify-center">
            {radarAxes.length >= 3 ? (
              <RadarChart axes={radarAxes} size={340} showLegend />
            ) : (
              <EmptyState title="Ni podatkov o kategorijah" />
            )}
          </div>
        </div>

        <div className="surface-card rounded-2xl border border-zinc-200/80 shadow-2xs p-4 sm:p-5">
          <SectionHeader
            title="Največje vrzeli"
            subtitle="Trenutno vs. cilj — prioriteta za optimizacijo"
            icon={<Target className="w-4 h-4" />}
          />
          <div className="mt-4">
            {topGaps.length > 0 ? (
              <HorizontalBarChart data={topGaps} max={100} height={8} showValue benchmarkLabel="Cilj" />
            ) : (
              <EmptyState title="Ni zaznanih vrzeli" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
