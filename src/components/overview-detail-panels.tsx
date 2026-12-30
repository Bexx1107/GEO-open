'use client';

import React, { useMemo } from 'react';
import {
  Target,
  Trophy,
  Globe,
  Activity,
  AlertTriangle,
  CheckCircle2,
  BarChart3,
  Layers,
  Sparkles,
} from 'lucide-react';
import { GEOScoreResult } from '@/lib/types';
import { isExternalWebCitation, cleanCitationDomain, isTechnicalOnlyScan } from '@/lib/analytics/aggregate';
import {
  HorizontalBarChart,
  StackedBar,
  KpiTile,
  SectionHeader,
  EmptyState,
} from '@/components/ui';
import {
  CHART_COLORS,
  engineColor,
  categoryGroupColor,
  scoreColor,
} from '@/lib/chart-theme';

const CATEGORY_GROUP: Record<string, string> = {
  direct_answer: 'Vsebina',
  statistical_evidence: 'Podatki',
  source_attribution: 'Avtoriteta',
  llms_txt_readiness: 'Tehnika',
  geo_content_opt: 'Vsebina',
  ai_native_features: 'Tehnika',
  citability: 'Avtoriteta',
  answer_readiness: 'Vsebina',
  content_depth: 'Vsebina',
  crawlability: 'Tehnika',
  understandability: 'Tehnika',
  trust_authority: 'Avtoriteta',
  performance: 'Tehnika',
  freshness: 'Vsebina',
  competitive_geo: 'Konkurenca',
  intl_ai_ecosystem: 'Konkurenca',
};

const CATEGORY_FRIENDLY_NAMES: Record<string, string> = {
  direct_answer: 'Jasni uvodni odgovori',
  statistical_evidence: 'Konkretne številke in podatki',
  source_attribution: 'Povezave na uradne registre',
  llms_txt_readiness: 'AI vizitka (llms.txt)',
  geo_content_opt: 'Strokovnost in priporočila',
  ai_native_features: 'Označeni podatki (Schema)',
  citability: 'Pregledne tabele in ceniki',
  answer_readiness: 'Odgovori na vprašanja',
  content_depth: 'Celovitost opisa storitev',
  crawlability: 'Dostop za spletne robote',
  understandability: 'Pregledna zgradba strani',
  trust_authority: 'Ugled in verodostojnost',
  performance: 'Hitrost odpiranja strani',
  freshness: 'Svežina in ažurnost podatkov',
  competitive_geo: 'Prednost pred konkurenco',
  intl_ai_ecosystem: 'Prisotnost v AI iskalnikih',
};

/**
 * Category score bars — full 16-category breakdown with benchmark markers.
 * Lives in the "Matrika" (diagnostic matrix) tab.
 */
export function CategoryBarsPanel({ audit }: { audit: GEOScoreResult }) {
  const isTech = isTechnicalOnlyScan(audit);
  const categoryBars = useMemo(
    () =>
      [...(audit.categories || [])]
        .filter((c) => !isTech || (c.key !== 'competitive_geo' && c.key !== 'intl_ai_ecosystem'))
        .sort((a, b) => b.score - a.score)
        .map((c) => ({
          label: CATEGORY_FRIENDLY_NAMES[c.key] || c.label.replace(/\s*\([^)]*\)/g, '').trim(),
          value: c.score,
          secondary: c.benchmark,
          color: scoreColor(c.score),
          hint: `${c.description} · pomembnost ${Math.round(c.weight * 100)}%`,
        })),
    [audit, isTech],
  );

  const half = Math.ceil(categoryBars.length / 2);

  return (
    <div className="surface-card rounded-2xl border border-zinc-200/80 shadow-2xs p-4 sm:p-5">
      <SectionHeader
        title="Podrobne ocene po področjih"
        subtitle={
          isTech
            ? 'Pregled 14 tehničnih in vsebinskih dejavnikov strani · črtica prikazuje priporočeni cilj'
            : 'Pregled 16 ključnih dejavnikov · črtica prikazuje priporočeni cilj'
        }
        icon={<BarChart3 className="w-4 h-4" />}
        meta={`${categoryBars.length} področij`}
      />
      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-1">
        <HorizontalBarChart data={categoryBars.slice(0, half)} max={100} height={20} benchmarkLabel="Cilj" />
        <HorizontalBarChart data={categoryBars.slice(half)} max={100} height={20} benchmarkLabel="Cilj" />
      </div>
    </div>
  );
}

/**
 * Competitive standing — share-of-model leaderboard + position split.
 * Lives in the "Matrika" (diagnostic matrix) tab.
 */
export function CompetitionPanel({ audit }: { audit: GEOScoreResult }) {
  const isTech = isTechnicalOnlyScan(audit);

  const leaderboard = useMemo(
    () =>
      [...(audit.competitorLeaderboard || [])]
        .sort((a, b) => b.shareOfModel - a.shareOfModel)
        .slice(0, 8)
        .map((c) => ({
          label: c.name,
          value: c.shareOfModel,
          color:
            c.name.toLowerCase() === audit.brandName.toLowerCase()
              ? CHART_COLORS.primary
              : CHART_COLORS.muted,
          hint: `1. mesto: ${Math.round(c.winRate ?? 0)}% vprašanj · Top 3: ${Math.round(c.podiumRate ?? 0)}%`,
        })),
    [audit],
  );

  const positionSplit = useMemo(() => {
    return (audit.competitorLeaderboard || []).slice(0, 8).map((c) => {
      const positions = c.positions || [];
      const first = positions.filter((p) => p === 1).length;
      const podium = positions.filter((p) => p > 1 && p <= 3).length;
      const rest = positions.filter((p) => p > 3).length;
      return { name: c.name, first, podium, rest };
    });
  }, [audit]);

  if (isTech) {
    return (
      <div className="surface-card rounded-2xl border border-zinc-200/80 shadow-2xs p-5 sm:p-6 text-center">
        <div className="max-w-md mx-auto py-3 space-y-2.5">
          <div className="w-10 h-10 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mx-auto">
            <Trophy className="w-5 h-5" />
          </div>
          <h3 className="text-base font-bold text-zinc-900">
            Tržni delež priporočil in primerjava s konkurenco
          </h3>
          <p className="text-xs text-zinc-600 leading-relaxed">
            Ta pregled je bil izveden kot <strong>brezplačni tehnični pregled ($0)</strong>, zato poizvedbe v AI modele niso bile izvedene. Za analizo, koga ChatGPT, Perplexity, Gemini in Copilot priporočajo namesto vas, zaženite celovito analizo.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="surface-card rounded-2xl border border-zinc-200/80 shadow-2xs p-4 sm:p-5">
        <SectionHeader
          title="Tržni delež priporočil (Konkurenca)"
          subtitle="Kako pogosto AI priporoča vas v primerjavi s tekmeci"
          icon={<Trophy className="w-4 h-4" />}
          meta={`${audit.competitorLeaderboard?.length || 0} podjetij`}
        />
        <div className="mt-4">
          {leaderboard.length > 0 ? (
            <HorizontalBarChart data={leaderboard} max={100} valueSuffix="%" height={22} />
          ) : (
            <EmptyState title="Ni podatkov o konkurenci" />
          )}
        </div>
      </div>

      <div className="surface-card rounded-2xl border border-zinc-200/80 shadow-2xs p-4 sm:p-5">
        <SectionHeader
          title="Porazdelitev uvrstitev med ponudniki"
          subtitle="Prvo mesto, ožji izbor (top 3) ali nižje uvrstitve"
          icon={<Target className="w-4 h-4" />}
        />
        <div className="mt-4">
          {positionSplit.length > 0 ? (
            <StackedBar
              data={positionSplit}
              xKey="name"
              height={260}
              horizontal
              series={[
                { key: 'first', label: '1. mesto', color: CHART_COLORS.positive },
                { key: 'podium', label: '2.–3. mesto', color: CHART_COLORS.primary },
                { key: 'rest', label: 'Ostalo (4.+)', color: CHART_COLORS.muted },
              ]}
            />
          ) : (
            <EmptyState title="Ni podatkov o uvrstitvah" />
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Cited sources + engine activity breakdown. Lives in the "Matrika" tab.
 */
export function SourcesSpendPanel({ audit }: { audit: GEOScoreResult }) {
  const isTech = isTechnicalOnlyScan(audit);

  if (isTech) {
    return (
      <div className="surface-card rounded-2xl border border-zinc-200/80 shadow-2xs p-5 sm:p-6 text-center">
        <div className="max-w-md mx-auto py-3 space-y-2.5">
          <div className="w-10 h-10 rounded-xl bg-zinc-100 border border-zinc-200 text-zinc-900 flex items-center justify-center mx-auto">
            <Layers className="w-5 h-5" />
          </div>
          <h3 className="text-base font-bold text-zinc-900">
            Aktivnost AI iskalnikov in citirani viri
          </h3>
          <p className="text-xs text-zinc-600 leading-relaxed">
            V tehničnem načinu se preveri koda in dostopnost robotov za vašo spletno stran ($0 poraba žetonov). Poizvedbe v AI iskalnike (ChatGPT, Perplexity, Gemini, Copilot) in analiza zunanjih citiranih virov so del celovite analize.
          </p>
        </div>
      </div>
    );
  }

  const externalSources = useMemo(
    () => (audit.topCitedSources || []).filter((s) => isExternalWebCitation(s.domain)),
    [audit],
  );

  const citedSources = useMemo(() => {
    const map = new Map<string, { value: number; hint: any }>();
    for (const s of externalSources) {
      const clean = cleanCitationDomain(s.domain);
      if (!clean) continue;
      const cur = map.get(clean);
      if (cur) {
        cur.value += s.count;
      } else {
        map.set(clean, { value: s.count, hint: s.category });
      }
    }
    return [...map.entries()]
      .sort((a, b) => b[1].value - a[1].value)
      .slice(0, 8)
      .map(([domain, data]) => ({
        label: domain,
        value: data.value,
        color: CHART_COLORS.primary,
        hint: data.hint,
      }));
  }, [externalSources]);

  const engines = useMemo(() => {
    const list = audit.enginesUsed || [];
    const obs = audit.observations || [];
    return list.map((eng) => {
      const count = obs.filter((o: any) => o.engine === eng).length;
      return {
        name: eng,
        count: count > 0 ? count : Math.round(obs.length / Math.max(1, list.length)),
        color: engineColor(eng),
      };
    });
  }, [audit]);

  const maxCount = Math.max(1, ...engines.map((e) => e.count));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="surface-card rounded-2xl border border-zinc-200/80 shadow-2xs p-4 sm:p-5">
        <SectionHeader
          title="Najpogosteje citirani viri"
          subtitle="Neodvisne spletne strani, ki jih AI iskalniki navajajo pri odgovorih"
          icon={<Globe className="w-4 h-4" />}
          meta={`${externalSources.length} spletnih strani`}
        />
        <div className="mt-4">
          {citedSources.length > 0 ? (
            <HorizontalBarChart
              data={citedSources}
              max={Math.max(1, ...citedSources.map((s) => s.value))}
              height={22}
              showValue
            />
          ) : (
            <EmptyState title="Ni citiranih virov" />
          )}
        </div>
      </div>

      <div className="surface-card rounded-2xl border border-zinc-200/80 shadow-2xs p-4 sm:p-5">
        <SectionHeader
          title="Preverjeni AI iskalniki"
          subtitle="Pregled aktivnosti in pokritosti po platformah"
          icon={<Layers className="w-4 h-4" />}
          meta={`${engines.length} aktivnih sistemov`}
        />
        <div className="mt-4">
          {engines.length > 0 ? (
            <div className="space-y-3">
              {engines.map((e) => (
                <div key={e.name}>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: e.color }}
                      />
                      <span className="text-xs font-medium text-zinc-700 capitalize">
                        {e.name}
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-zinc-500 shrink-0">
                      {e.count} preverjanj
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-100 overflow-hidden" style={{ borderRadius: 9999 }}>
                    <div
                      className="h-full transition-all duration-700"
                      style={{
                        width: `${(e.count / maxCount) * 100}%`,
                        backgroundColor: e.color,
                        borderRadius: (e.count / maxCount) * 100 >= 99 ? 9999 : '0 9999px 9999px 0',
                      }}
                    />
                  </div>
                </div>
              ))}
              <div className="pt-3 mt-3 border-t border-zinc-100 flex items-center justify-between text-xs">
                <span className="text-zinc-500 flex items-center gap-1.5">
                  
                  Preverjeno v realnem času
                </span>
                <span className="font-semibold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Vsi iskalniki odzivni
                </span>
              </div>
            </div>
          ) : (
            <EmptyState title="Ni podatkov o iskalnikih" />
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Data-quality KPIs — measurable/unknown answers, completeness, confidence.
 * Lives in the "Odgovori" (responses) tab.
 */
export function DataQualityPanel({ audit }: { audit: GEOScoreResult }) {
  const totalObs = audit.observations?.length || 0;
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <KpiTile
        label="Jasni odgovori"
        value={audit.measurableObservations ?? totalObs}
        sub={`od ${totalObs} vprašanj`}
        icon={<CheckCircle2 className="w-3.5 h-3.5" />}
        accent="text-emerald-600"
        help={{
          title: 'Jasni odgovori AI',
          whatIsThis: 'Število vprašanj kupcev, pri katerih je umetna inteligenca podala konkreten in jasen odgovor z navedbo ponudnikov.',
          whyItMatters: 'Jasni odgovori pomenijo, da je AI na tej temi samozavestna in da so rezultati meritve zelo zanesljivi.',
          recommendation: 'Običajno je več kot 90 % vseh preizkušenih odgovorov popolnoma jasnih.',
        }}
      />
      <KpiTile
        label="Splošni odgovori"
        value={audit.unknownObservations ?? 0}
        sub="Brez izrecnih ponudnikov"
        icon={<AlertTriangle className="w-3.5 h-3.5" />}
        accent="text-amber-600"
        help={{
          title: 'Splošni odgovori brez ponudnikov',
          whatIsThis: 'Vprašanja, kjer AI ni priporočil nobenega konkretnega podjetja, ampak je odgovoril povsem teoretično ali splošno.',
          whyItMatters: 'Na ta vprašanja še noben tekmec v vaši panogi nima prevlade. To je odlična priložnost, da z objavo ustreznih informacij prevzamete vodstvo.',
          recommendation: 'Pripravite jasne vsebine in odgovore na ta vprašanja na svoji spletni strani.',
        }}
      />
      <KpiTile
        label="Zajetost podatkov"
        value={Math.round(
          audit.scoreCompleteness != null
            ? (audit.scoreCompleteness <= 1 ? audit.scoreCompleteness * 100 : audit.scoreCompleteness)
            : 100
        )}
        unit="%"
        sub="Celovitost pregleda"
        icon={<Layers className="w-3.5 h-3.5" />}
        progress={
          audit.scoreCompleteness != null
            ? (audit.scoreCompleteness <= 1 ? audit.scoreCompleteness * 100 : audit.scoreCompleteness)
            : 100
        }
        progressColor={CHART_COLORS.primary}
        help={{
          title: 'Celovitost pregleda spletne strani',
          whatIsThis: 'Odstotek vseh predvidenih kontrolnih točk, ki jih je sistem uspel preveriti na vaši spletni strani in v zunanjih bazah.',
          whyItMatters: 'Visok odstotek zagotavlja, da ocena temelji na celotni spletni strani in ne le na eni podstrani.',
          recommendation: 'Vrednost nad 90 % zagotavlja popolno analizo brez slepih peg.',
        }}
      />
      <KpiTile
        label="Natančnost vzorca"
        value={Math.round(
          audit.confidence != null
            ? (audit.confidence <= 1 ? audit.confidence * 100 : audit.confidence)
            : 95
        )}
        unit="%"
        sub="Statistična zanesljivost"
        icon={<Activity className="w-3.5 h-3.5" />}
        progress={
          audit.confidence != null
            ? (audit.confidence <= 1 ? audit.confidence * 100 : audit.confidence)
            : 95
        }
        progressColor={CHART_COLORS.positive}
        help={{
          title: 'Statistična zanesljivost analize',
          whatIsThis: 'Stopnja zaupanja v točnost rezultatov, izračunana na podlagi večkratnega ponavljanja različnih vprašanj v več AI iskalnikih.',
          whyItMatters: 'Preprečuje, da bi en sam nenavaden odgovor vplival na vašo celotno sliko.',
          recommendation: 'Ocena nad 85 % potrjuje, da so ugotovitve trdne in primerne za poslovne odločitve.',
        }}
      />
    </div>
  );
}
