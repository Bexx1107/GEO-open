'use client';

import React, { useState } from 'react';
import { GEOScoreResult, CompetitorMention, CitationSource, CitationSourceCategory } from '@/lib/types';
import { isExternalWebCitation } from '@/lib/analytics/aggregate';
import {
  Users,
  Link2,
  ExternalLink,
  ShieldCheck,
  Award,
  BarChart3,
  Search,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  TrendingUp,
  Filter,
  Trophy,
  Zap,
  Swords,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { CompanyProfile } from '@/lib/types';

interface CompetitorIntelligenceProps {
  audit: GEOScoreResult;
  company?: CompanyProfile | null;
}

export function CompetitorIntelligence({ audit, company }: CompetitorIntelligenceProps) {
  const [activeTab, setActiveTab] = useState<'som' | 'battlecard' | 'sources' | 'gap'>('som');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [matrixOpen, setMatrixOpen] = useState(false);

  const competitors = audit.competitorLeaderboard || [];
  const sources = (audit.topCitedSources || []).filter((s) => isExternalWebCitation(s.domain));
  const brandSoM = audit.shareOfModel ?? Math.round(audit.citationRate);
  const brandSourceRate = audit.sourceCitationRate ?? Math.round(audit.citationRate * 0.7);

  // Accurate breakdown of Target Brand rankings across measurable queries
  const targetStats = React.useMemo(() => {
    const obsList = Array.isArray(audit.observations) ? audit.observations : [];
    const total = audit.measurableObservations || obsList.length || 1;
    const citedObs = obsList.filter((o) => o.cited || o.brandRecommended);
    const citedCount = citedObs.length;
    const winsCount = citedObs.filter((o) => o.position === 1).length;
    const podiumCount = citedObs.filter(
      (o) => typeof o.position === 'number' && o.position >= 1 && o.position <= 3
    ).length;
    const mentionedCount = obsList.filter(
      (o) => o.cited || o.brandRecommended || o.isBrandMentioned || o.brandMentioned
    ).length;
    const missingCount = Math.max(0, total - mentionedCount);

    const winRate = audit.winRate ?? (total > 0 ? Math.round((winsCount / total) * 1000) / 10 : 0);
    const podiumRate = audit.podiumRate ?? (total > 0 ? Math.round((podiumCount / total) * 1000) / 10 : 0);

    return {
      total,
      citedCount,
      winsCount,
      podiumCount,
      mentionedCount,
      missingCount,
      winRate,
      podiumRate,
    };
  }, [audit]);

  const domainAggregates = React.useMemo(() => {
    const map = new Map<string, { domain: string; count: number; category: CitationSourceCategory; sampleUrl: string }>();
    for (const s of sources) {
      const existing = map.get(s.domain);
      if (existing) {
        existing.count += s.count;
      } else {
        map.set(s.domain, { domain: s.domain, count: s.count, category: s.category, sampleUrl: s.url || '' });
      }
    }
    const total = Array.from(map.values()).reduce((acc, curr) => acc + curr.count, 0);
    return Array.from(map.values())
      .map((d) => ({
        ...d,
        sharePercent: total > 0 ? Math.round((d.count / total) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);
  }, [sources]);

  const categoryBreakdown = React.useMemo(() => {
    const counts: Record<string, number> = {
      forum_community: 0,
      comparison_portal: 0,
      news_media: 0,
      authority_directory: 0,
      other: 0,
    };
    let total = 0;
    for (const s of sources) {
      const cat = counts[s.category] !== undefined ? s.category : 'other';
      counts[cat] += s.count;
      total += s.count;
    }
    return {
      counts,
      total,
      forumPct: total > 0 ? Math.round((counts.forum_community / total) * 100) : 0,
      comparisonPct: total > 0 ? Math.round((counts.comparison_portal / total) * 100) : 0,
      mediaPct: total > 0 ? Math.round((counts.news_media / total) * 100) : 0,
      authorityPct: total > 0 ? Math.round((counts.authority_directory / total) * 100) : 0,
    };
  }, [sources]);

  // Default rivals for Battlecard: from company profile or top 3 detected
  const battlecardRivals = (company?.competitors && company.competitors.length > 0)
    ? company.competitors.slice(0, 3)
    : competitors.slice(0, 3).map((c) => c.name);

  // Leaderboard items combining Target Brand + Competitors with Win and Podium stats
  const leaderboardItems = [
    {
      name: audit.brandName,
      domain: (audit.targetUrl || '').replace(/^https?:\/\//, '').replace(/\/.*$/, ''),
      shareOfModel: brandSoM,
      count: targetStats.citedCount,
      winRate: targetStats.winRate,
      podiumRate: targetStats.podiumRate,
      bestPosition: Math.min(...(audit.observations || []).filter((o) => o.position && o.position > 0).map((o) => o.position!), 99) === 99
        ? null
        : Math.min(...(audit.observations || []).filter((o) => o.position && o.position > 0).map((o) => o.position!)),
      isTarget: true,
    },
    ...competitors.map((c) => {
      const total = audit.measurableObservations || audit.observations?.length || 1;
      const positions = Array.isArray(c.positions) ? c.positions : [];
      const wins = positions.filter((p) => p === 1).length;
      const podiums = positions.filter((p) => p >= 1 && p <= 3).length;
      return {
        name: c.name,
        domain: c.domain || '',
        shareOfModel: c.shareOfModel || 0,
        count: c.count || 0,
        winRate: c.winRate ?? (total > 0 ? Math.round((wins / total) * 1000) / 10 : 0),
        podiumRate: c.podiumRate ?? (total > 0 ? Math.round((podiums / total) * 1000) / 10 : 0),
        bestPosition: c.bestPosition ?? null,
        isTarget: false,
      };
    }),
  ].sort((a, b) => b.shareOfModel - a.shareOfModel || (a.bestPosition ?? 99) - (b.bestPosition ?? 99));

  const filteredSources = categoryFilter === 'all'
    ? sources
    : sources.filter((s) => s.category === categoryFilter);

  const getCategoryBadge = (category: CitationSourceCategory) => {
    switch (category) {
      case 'forum_community':
        return { label: 'Forum / Skupnost', bg: 'bg-purple-500/10 text-purple-700  border-purple-500/20' };
      case 'comparison_portal':
        return { label: 'Primerjalnik / Ocene', bg: 'bg-amber-500/10 text-amber-700  border-amber-500/20' };
      case 'news_media':
        return { label: 'Novičarski medij', bg: 'bg-zinc-100 text-zinc-900  border-zinc-200' };
      case 'authority_directory':
        return { label: 'Uradni register / Imenik', bg: 'bg-emerald-500/10 text-emerald-700  border-emerald-500/20' };
      case 'target_site':
        return { label: 'Vaša domena', bg: 'bg-teal-500/10 text-teal-700  border-teal-500/20' };
      case 'competitor_site':
        return { label: 'Stran konkurenta', bg: 'bg-rose-500/10 text-rose-700  border-rose-500/20' };
      default:
        return { label: 'Drugi viri', bg: 'bg-zinc-500/10 text-zinc-700  border-zinc-500/20' };
    }
  };

  return (
    <div className="w-full space-y-4">
      <div className="surface-card p-5 sm:p-6 space-y-5 rounded-2xl border border-zinc-200/80  shadow-xs">
        {/* Header row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-200/80 ">
          <div>
            <div className="flex items-center space-x-2.5">
              <span className="p-1.5 rounded-lg bg-zinc-100 text-zinc-950  border border-zinc-200">
                <Users className="w-4 h-4" />
              </span>
              <h3 className="text-base font-bold text-zinc-900  tracking-tight">
                Konkurenca & Citirani viri
              </h3>
            </div>
            <p className="text-xs text-zinc-500  mt-1">
              Kdo zmaguje v priporočilih AI in iz katerih virov modeli črpajo dejstva.
            </p>
          </div>

          {/* Subtabs */}
          <div className="p-1 rounded-xl bg-zinc-100  border border-zinc-200/80  shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] flex items-center space-x-1 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('som')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer flex items-center space-x-1.5 ${
                activeTab === 'som'
                  ? 'bg-white  text-zinc-900  shadow-xs border border-zinc-200/80 '
                  : 'text-zinc-500  hover:text-zinc-900  hover:bg-zinc-200/40 '
              }`}
            >
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              <span>Lestvica priporočil</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('battlecard')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer flex items-center space-x-1.5 ${
                activeTab === 'battlecard'
                  ? 'bg-white  text-zinc-900  shadow-xs border border-zinc-200/80 '
                  : 'text-zinc-500  hover:text-zinc-900  hover:bg-zinc-200/40 '
              }`}
            >
              <Swords className="w-3.5 h-3.5 text-blue-500" />
              <span>Primerjava s tekmeci</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sources')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                activeTab === 'sources'
                  ? 'bg-white  text-zinc-900  shadow-xs border border-zinc-200/80 '
                  : 'text-zinc-500  hover:text-zinc-900  hover:bg-zinc-200/40 '
              }`}
            >
              Spletni viri ({sources.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('gap')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                activeTab === 'gap'
                  ? 'bg-white  text-zinc-900  shadow-xs border border-zinc-200/80 '
                  : 'text-zinc-500  hover:text-zinc-900  hover:bg-zinc-200/40 '
              }`}
            >
              Omemba vs. povezava
            </button>
          </div>
        </div>

        {/* Executive summary banner */}
        {audit.citationGapSummary && (
          <div className="p-3.5 rounded-xl border border-zinc-200 bg-zinc-50/80  text-xs text-zinc-700  flex items-start space-x-3">
            <TrendingUp className="w-4 h-4 text-zinc-950  mt-0.5 flex-shrink-0" />
            <div className="leading-relaxed">
              <span className="font-bold text-zinc-900 ">Ključna ugotovitev analize: </span>
              {audit.citationGapSummary}
            </div>
          </div>
        )}

        {/* TAB 0: WHO'S WINNING (LEADERBOARD) */}
        {activeTab === 'som' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-zinc-500  font-mono">
              <span>Delež priporočil (kako pogosto AI priporoči posamezno znamko):</span>
              <span className="text-[11px]">Skupaj poizvedb: {audit.measurableObservations}</span>
            </div>

            <div className="space-y-2.5">
              {leaderboardItems.map((item, idx) => (
                <div
                  key={idx}
                  className={`p-3.5 rounded-xl border transition-all ${
                    item.isTarget
                      ? 'border-zinc-950 bg-zinc-50/80'
                      : 'border-zinc-200/80  bg-white  hover:border-zinc-300 '
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center space-x-3 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold font-mono border ${
                          idx === 0
                            ? 'bg-amber-500/15 text-amber-600  border-amber-500/30'
                            : idx === 1
                            ? 'bg-zinc-200/80 text-zinc-700   border-zinc-300/60 '
                            : idx === 2
                            ? 'bg-amber-700/15 text-amber-800  border-amber-700/30'
                            : 'bg-zinc-100 text-zinc-500   border-zinc-200/60 '
                        }`}
                      >
                        {idx + 1}
                      </span>

                      <div className="min-w-0">
                        <div className="flex items-center space-x-2">
                          <span
                            className={`text-sm font-bold truncate ${
                              item.isTarget
                                ? 'text-zinc-950 '
                                : 'text-zinc-900 '
                            }`}
                          >
                            {item.name}
                          </span>
                          {item.isTarget && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-zinc-950 text-white  uppercase tracking-wider font-mono shadow-2xs">
                              Vaša znamka
                            </span>
                          )}
                        </div>
                        {item.domain && (
                          <span className="text-[11px] font-mono text-zinc-400  block truncate">
                            {item.domain}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center space-x-3 sm:space-x-4 flex-shrink-0 text-right">
                      {typeof item.winRate === 'number' && (
                        <div className="hidden md:block text-xs">
                          <span className="text-zinc-400  text-[10px] block">Zmage na 1. mestu</span>
                          <span className="font-bold text-amber-600  font-mono text-xs">
                            {item.winRate}%
                          </span>
                        </div>
                      )}

                      {typeof item.podiumRate === 'number' && (
                        <div className="hidden sm:block text-xs">
                          <span className="text-zinc-400  text-[10px] block">Med top 3</span>
                          <span className="font-bold text-purple-600  font-mono text-xs">
                            {item.podiumRate}%
                          </span>
                        </div>
                      )}

                      {item.bestPosition && (
                        <div className="hidden sm:block text-xs">
                          <span className="text-zinc-400  text-[10px] block">Najboljše mesto</span>
                          <span className="font-bold text-zinc-800  font-mono text-xs">
                            #{item.bestPosition}
                          </span>
                        </div>
                      )}

                      <div className="w-20 sm:w-24 text-right">
                        <span className="text-sm font-black text-zinc-900  font-mono">
                          {item.shareOfModel}%
                        </span>
                        <span className="text-[10px] text-zinc-400  block font-mono">
                          {item.count}/{audit.measurableObservations} poizvedb
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full bg-zinc-100 h-1.5 rounded-full overflow-hidden mt-3" style={{ borderRadius: 9999 }}>
                    <div
                      className={`h-full transition-all duration-700 ${
                        item.isTarget
                          ? 'bg-zinc-950'
                          : 'bg-zinc-400 '
                      }`}
                      style={{
                        width: `${Math.max(4, item.shareOfModel)}%`,
                        borderRadius: item.shareOfModel >= 99 ? 9999 : '0 9999px 9999px 0',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 1: HEAD-TO-HEAD BATTLECARD (PITCH TOOL) */}
        {activeTab === 'battlecard' && (
          <div className="space-y-4">
            {/* Top Pitch Insight Card */}
            <div className="p-4 rounded-xl border border-zinc-200 bg-blue-500/[0.04]  space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center space-x-2">
                  <span className="p-1.5 rounded-lg bg-zinc-100 text-zinc-950  border border-zinc-200">
                    <Swords className="w-4 h-4" />
                  </span>
                  <div>
                    <h4 className="text-xs font-bold text-zinc-900  uppercase tracking-wider">
                      Primerjava z neposrednimi tekmeci
                    </h4>
                    <p className="text-[11px] text-zinc-500 ">
                      Neposredna primerjava vašega podjetja <strong className="text-zinc-800 ">{audit.brandName}</strong> z glavnimi konkurenti pri vseh preizkušenih vprašanjih kupcev.
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-white  border border-zinc-200  text-zinc-700 ">
                    Tekmeci: {battlecardRivals.length > 0 ? battlecardRivals.join(', ') : 'Zaznani iz odgovorov'}
                  </span>
                </div>
              </div>

              {/* KPI Overview row: SoM, Win Rate, Podium Rate, Rivals */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {/* 1. Share of Model */}
                <div className="p-3.5 rounded-xl border border-zinc-200 bg-blue-500/[0.04]  space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-zinc-950  font-medium">
                    <span>Delež priporočil</span>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-2xl font-black text-zinc-950  font-mono">
                    {brandSoM}%
                  </div>
                  <div className="text-[10px] text-zinc-500  font-mono">
                    {targetStats.citedCount} od {targetStats.total} vprašanj
                  </div>
                </div>

                {/* 2. Zmage (#1 Mesto) */}
                <div className="p-3.5 rounded-xl border border-amber-500/20 bg-amber-500/[0.04]  space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-amber-600  font-medium">
                    <span>1. mesto med vsemi</span>
                    <Trophy className="w-3.5 h-3.5 text-amber-500" />
                  </div>
                  <div className="text-2xl font-black text-zinc-950  font-mono">
                    {targetStats.winRate}%
                  </div>
                  <div className="text-[10px] text-zinc-500  font-mono">
                    {targetStats.winsCount}x prvo priporočilo
                  </div>
                </div>

                {/* 3. Ožji izbor (Top 3 Podium) */}
                <div className="p-3.5 rounded-xl border border-purple-500/20 bg-purple-500/[0.04]  space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-purple-600  font-medium">
                    <span>Med prvimi tremi (Top 3)</span>
                    <Award className="w-3.5 h-3.5 text-purple-500" />
                  </div>
                  <div className="text-2xl font-black text-zinc-950  font-mono">
                    {targetStats.podiumRate}%
                  </div>
                  <div className="text-[10px] text-zinc-500  font-mono">
                    {targetStats.podiumCount}x v ožjem izboru
                  </div>
                </div>

                {/* 4. Glavni konkurent */}
                <div className="p-3.5 rounded-xl border border-zinc-200/80  bg-zinc-50/50  space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-zinc-600  font-medium">
                    <span>Glavni tekmec</span>
                    <Swords className="w-3.5 h-3.5 text-zinc-500" />
                  </div>
                  <div className="text-base font-bold text-zinc-950  truncate">
                    {battlecardRivals[0] || 'Zaznani tekmeci'}
                  </div>
                  <div className="text-[10px] text-zinc-500  font-mono">
                    {competitors.find((c) => c.name.toLowerCase().includes((battlecardRivals[0] || '').toLowerCase()))
                      ? `${competitors.find((c) => c.name.toLowerCase().includes((battlecardRivals[0] || '').toLowerCase()))?.shareOfModel}% priporočil`
                      : 'Konkurenca za 1. mesto'}
                  </div>
                </div>
              </div>

              {/* Pitch Hook */}
              <div className="p-3 rounded-lg bg-white/80  border border-blue-500/10 text-xs text-zinc-700  leading-relaxed flex items-start space-x-2.5">
                <Trophy className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-zinc-900 ">Ključno spoznanje za vaše poslovanje: </span>
                  {targetStats.winRate < 35 && targetStats.podiumRate >= 50 ? (
                    <span>
                      {audit.brandName} je redno v ožjem izboru AI modelov (<strong className="font-mono">med prvimi tremi v {targetStats.podiumRate} %</strong> vprašanj), vendar na samem prvem mestu pristane le v <strong className="font-mono">{targetStats.winRate} %</strong> primerov. Tekmeci ({battlecardRivals[0] || 'vodilna konkurenca'}) trenutno pobirajo največ neposrednih strank. Z dodajanjem jasnih odgovorov in kontaktnih podatkov na vaši spletni strani lahko {audit.brandName} takoj prevzame 1. mesto.
                    </span>
                  ) : brandSoM >= 70 ? (
                    <span>
                      {audit.brandName} ima odličen vodilni položaj z <strong className="font-mono">{brandSoM} % priporočil</strong> in <strong className="font-mono">{targetStats.winRate} %</strong> zmagami na 1. mestu, vendar konkurenca ({battlecardRivals[0] || 'tekmeci'}) pospešeno napreduje pri specifičnih primerjavah. Poskrbite za redno posodabljanje ponudbe.
                    </span>
                  ) : (
                    <span>
                      AI iskalniki pri vprašanjih kupcev trenutno pogosteje priporočajo konkurenco ({battlecardRivals[0] || 'vodilne tekmece'}), medtem ko vas priporočijo v <strong className="font-mono">{brandSoM} %</strong> primerov (prvo mesto: <strong className="font-mono">{targetStats.winRate} %</strong>). Z ureditvijo točnih podatkov in pogostih vprašanj lahko hitro pridobite prednost.
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Collapsible Side-by-Side Matrix Table */}
            <div className="border border-zinc-200/80  rounded-xl overflow-hidden text-xs">
              <button
                type="button"
                onClick={() => setMatrixOpen(!matrixOpen)}
                className="w-full flex items-center justify-between p-3 bg-zinc-50  hover:bg-zinc-100  transition-colors cursor-pointer"
              >
                <span className="font-semibold text-zinc-700  flex items-center space-x-2">
                  {matrixOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  <span>Podroben pregled po vprašanjih ({audit.observations.length})</span>
                </span>
                <span className="text-[11px] text-zinc-400 font-mono">
                  {matrixOpen ? 'Skrij' : 'Prikaži'}
                </span>
              </button>

              {matrixOpen && (
                <div className="overflow-x-auto border-t border-zinc-200/80 ">
                  <table className="w-full text-left">
                    <thead className="bg-zinc-50  border-b border-zinc-200/80  text-[11px] font-mono text-zinc-500 ">
                      <tr>
                        <th className="p-3 font-semibold">Vprašanje kupca & AI iskalnik</th>
                        <th className="p-3 font-semibold text-zinc-950  bg-zinc-100 ">
                          {audit.brandName} (Vaše podjetje)
                        </th>
                        {battlecardRivals.map((rival, rIdx) => (
                          <th key={rIdx} className="p-3 font-semibold">
                            {rival}
                          </th>
                        ))}
                        <th className="p-3 font-semibold text-right">Izbira #1</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 ">
                      {audit.observations.map((obs, qIdx) => {
                        const rivalsFound = obs.competitorsFound || obs.aiJudgeResult?.competitors || [];
                        const targetPos = (obs.cited && typeof obs.position === 'number' && obs.position > 0) ? obs.position : null;

                        // Collect all ranked candidates to evaluate true relative winner
                        type RankedEntity = { name: string; position: number; isTarget: boolean };
                        const ranked: RankedEntity[] = [];
                        if (targetPos !== null) {
                          ranked.push({ name: audit.brandName, position: targetPos, isTarget: true });
                        }
                        for (const r of rivalsFound) {
                          if (typeof r.position === 'number' && r.position > 0) {
                            ranked.push({ name: r.name, position: r.position, isTarget: false });
                          }
                        }
                        ranked.sort((a, b) => a.position - b.position);

                        const topPick = ranked.length > 0 ? ranked[0] : null;

                        return (
                          <tr key={qIdx} className="hover:bg-zinc-50/70  transition-colors">
                            {/* Query & Engine */}
                            <td className="p-3 space-y-1 max-w-[240px]">
                              <div className="flex items-center space-x-1.5">
                                <span className="text-[10px] font-mono font-bold text-zinc-400">#{qIdx + 1}</span>
                                <span className="text-[10px] font-mono uppercase px-1.5 py-0.2 rounded bg-zinc-100  text-zinc-600 ">
                                  {obs.engine}
                                </span>
                              </div>
                              <p className="text-xs font-medium text-zinc-800  line-clamp-2" title={obs.promptText}>
                                {obs.promptText}
                              </p>
                            </td>

                            {/* Target Brand Result */}
                            <td className="p-3 bg-zinc-50/60 ">
                              {obs.cited ? (
                                targetPos === 1 ? (
                                  <div className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-700  border border-amber-500/20 font-mono font-semibold text-[11px]">
                                    <Trophy className="w-3 h-3 text-amber-500" />
                                    <span>#1 Zmagovalec</span>
                                  </div>
                                ) : targetPos === 2 ? (
                                  <div className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-900  border border-zinc-200 font-mono font-semibold text-[11px]">
                                    <span>🥈 #2 Ožji izbor</span>
                                  </div>
                                ) : targetPos === 3 ? (
                                  <div className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-amber-700/10 text-amber-800  border border-amber-700/20 font-mono font-semibold text-[11px]">
                                    <span>🥉 #3 Ožji izbor</span>
                                  </div>
                                ) : targetPos && targetPos >= 4 ? (
                                  <div className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-zinc-100  text-zinc-700  border border-zinc-200  font-mono text-[11px]">
                                    <span>#{targetPos} Širši izbor</span>
                                  </div>
                                ) : (
                                  <div className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600  border border-emerald-500/20 font-mono font-semibold text-[11px]">
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>Priporočeno</span>
                                  </div>
                                )
                              ) : obs.isBrandMentioned ? (
                                <span className="text-[11px] font-mono text-zinc-600  bg-zinc-100  px-2 py-0.5 rounded-md">
                                  Omenjeno (brez izbora)
                                </span>
                              ) : (
                                <span className="text-[11px] font-mono text-zinc-500  bg-zinc-100 px-2 py-0.5 rounded-md">
                                  Odsotno
                                </span>
                              )}
                            </td>

                            {/* Rivals Results */}
                            {battlecardRivals.map((rival, rIdx) => {
                              const match = rivalsFound.find((c) =>
                                c.name.toLowerCase().includes(rival.toLowerCase()) ||
                                rival.toLowerCase().includes(c.name.toLowerCase())
                              );

                              if (!match) {
                                return (
                                  <td key={rIdx} className="p-3">
                                    <span className="text-zinc-300  font-mono text-[11px]">–</span>
                                  </td>
                                );
                              }

                              const pos = match.position;
                              return (
                                <td key={rIdx} className="p-3">
                                  {pos === 1 ? (
                                    <div className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-700  border border-amber-500/20 font-mono font-semibold text-[11px]">
                                      <Trophy className="w-3 h-3 text-amber-500" />
                                      <span>#1 Zmaga</span>
                                    </div>
                                  ) : pos === 2 ? (
                                    <div className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-900  border border-zinc-200 font-mono text-[11px]">
                                      <span>🥈 #2</span>
                                    </div>
                                  ) : pos === 3 ? (
                                    <div className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-amber-700/10 text-amber-800  border border-amber-700/20 font-mono text-[11px]">
                                      <span>🥉 #3</span>
                                    </div>
                                  ) : pos && pos >= 4 ? (
                                    <div className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-zinc-100  text-zinc-700  border border-zinc-200  font-mono text-[11px]">
                                      <span>#{pos}</span>
                                    </div>
                                  ) : (
                                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-zinc-100  text-zinc-600  font-mono text-[11px]">
                                      <span>Omenjeno</span>
                                    </span>
                                  )}
                                </td>
                              );
                            })}

                            {/* Winner */}
                            <td className="p-3 text-right">
                              {topPick ? (
                                topPick.isTarget ? (
                                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700  border border-emerald-500/20 font-semibold text-[11px]">
                                    <Trophy className="w-3 h-3 text-amber-500" />
                                    <span>{audit.brandName} (#{topPick.position})</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-800  border border-amber-500/20 font-semibold text-[11px]">
                                    <Trophy className="w-3 h-3 text-amber-500" />
                                    <span>{topPick.name} (#{topPick.position})</span>
                                  </span>
                                )
                              ) : obs.cited ? (
                                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700  border border-emerald-500/20 font-semibold text-[11px]">
                                  <span>{audit.brandName}</span>
                                </span>
                              ) : rivalsFound.length > 0 ? (
                                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-zinc-100  text-zinc-700  font-mono text-[11px]">
                                  <span>{rivalsFound[0].name}</span>
                                </span>
                              ) : (
                                <span className="text-zinc-400 font-mono text-[11px]">Nevtralno</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: CITATION SOURCE GRAPH */}
        {activeTab === 'sources' && (
          <div className="space-y-4">
            {/* 1. Actionable Strategic Recommendation Box */}
            <div className="p-4 rounded-xl border border-indigo-500/20 bg-indigo-500/[0.04]  space-y-2">
              <div className="flex items-center space-x-2">
                <span className="p-1 rounded-md bg-indigo-500/10 text-indigo-600 ">
                  <Zap className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-bold text-zinc-900  uppercase tracking-wider">
                  Praktični nasvet za večjo prepoznavnost
                </span>
              </div>
              <p className="text-xs text-zinc-700  leading-relaxed">
                {categoryBreakdown.forumPct + categoryBreakdown.comparisonPct >= 30 ? (
                  <span>
                    Ker več kot <strong className="font-mono text-zinc-950 ">{categoryBreakdown.forumPct + categoryBreakdown.comparisonPct} %</strong> vseh virov izhaja iz ocen kupcev, primerjalnikov in forumov, je zbiranje resničnih mnenj strank do <strong className="text-indigo-600 ">3× bolj učinkovito</strong> za priporočila v ChatGPT in Perplexity kot klasični oglasi.
                  </span>
                ) : (
                  <span>
                    AI iskalniki za to panogo v <strong className="font-mono text-zinc-950 ">{categoryBreakdown.authorityPct + categoryBreakdown.mediaPct} %</strong> primerov navajajo uradne registre in medijske vire. Priporočamo uskladitev podatkov v uradnih poslovnih imenikih in panožnih portalih.
                  </span>
                )}
              </p>
            </div>

            {/* 2. Category Distribution Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl border border-zinc-200/80  bg-zinc-50/50 ">
                <div className="text-[11px] text-zinc-500  font-medium">Forumi in skupnosti</div>
                <div className="text-lg font-black text-zinc-900  num-mono mt-0.5">
                  {categoryBreakdown.forumPct} %
                </div>
                <div className="text-[10px] text-zinc-400 font-mono">{categoryBreakdown.counts.forum_community} citatov</div>
              </div>

              <div className="p-3 rounded-xl border border-zinc-200/80  bg-zinc-50/50 ">
                <div className="text-[11px] text-zinc-500  font-medium">Primerjalniki in testi</div>
                <div className="text-lg font-black text-zinc-900  num-mono mt-0.5">
                  {categoryBreakdown.comparisonPct} %
                </div>
                <div className="text-[10px] text-zinc-400 font-mono">{categoryBreakdown.counts.comparison_portal} citatov</div>
              </div>

              <div className="p-3 rounded-xl border border-zinc-200/80  bg-zinc-50/50 ">
                <div className="text-[11px] text-zinc-500  font-medium">Mediji in novice</div>
                <div className="text-lg font-black text-zinc-900  num-mono mt-0.5">
                  {categoryBreakdown.mediaPct} %
                </div>
                <div className="text-[10px] text-zinc-400 font-mono">{categoryBreakdown.counts.news_media} citatov</div>
              </div>

              <div className="p-3 rounded-xl border border-zinc-200/80  bg-zinc-50/50 ">
                <div className="text-[11px] text-zinc-500  font-medium">Uradni imeniki</div>
                <div className="text-lg font-black text-zinc-900  num-mono mt-0.5">
                  {categoryBreakdown.authorityPct} %
                </div>
                <div className="text-[10px] text-zinc-400 font-mono">{categoryBreakdown.counts.authority_directory} citatov</div>
              </div>
            </div>

            {/* 3. Top Domain Share Leaderboard (Visual progress bars) */}
            {domainAggregates.length > 0 && (
              <div className="p-4 rounded-xl border border-zinc-200/80  bg-white  space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <BarChart3 className="w-3.5 h-3.5 text-blue-500" />
                    <span className="text-xs font-bold text-zinc-900  uppercase tracking-wider">
                      Najvplivnejše spletne strani za AI iskalnike
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-400 font-mono">
                    Skupaj {domainAggregates.length} spletnih strani
                  </span>
                </div>

                <div className="space-y-2">
                  {domainAggregates.slice(0, 5).map((dom, dIdx) => (
                    <div key={dIdx} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-medium text-zinc-800  flex items-center space-x-1.5">
                          <span className="text-zinc-400 text-[10px]">#{dIdx + 1}</span>
                          <span>{dom.domain}</span>
                        </span>
                        <span className="font-mono text-xs text-zinc-600 ">
                          <strong className="text-zinc-900 ">{dom.sharePercent} %</strong> ({dom.count}×)
                        </span>
                      </div>
                      <div className="w-full bg-zinc-100 h-1.5 rounded-full overflow-hidden" style={{ borderRadius: 9999 }}>
                        <div
                          className="bg-indigo-500 h-full transition-all duration-500"
                          style={{
                            width: `${Math.max(5, dom.sharePercent)}%`,
                            borderRadius: dom.sharePercent >= 99 ? 9999 : '0 9999px 9999px 0',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Filter pills */}
            <div className="flex items-center space-x-2 overflow-x-auto pb-1 text-xs">
              <span className="text-zinc-400  text-[11px] font-medium flex items-center space-x-1">
                <Filter className="w-3 h-3" />
                <span>Kategorija:</span>
              </span>
              {[
                { id: 'all', label: 'Vsi viri' },
                { id: 'forum_community', label: 'Forumi & Skupnosti' },
                { id: 'comparison_portal', label: 'Primerjalniki & Testi' },
                { id: 'news_media', label: 'Novičarski mediji' },
                { id: 'authority_directory', label: 'Uradni registri' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setCategoryFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs transition-all font-semibold shadow-2xs active:scale-[0.98] cursor-pointer ${
                    categoryFilter === f.id
                      ? 'bg-zinc-950 text-white   shadow-xs'
                      : 'bg-white  text-zinc-600  hover:text-zinc-900  hover:bg-zinc-100  border border-zinc-200/80 '
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredSources.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-zinc-200  rounded-xl text-xs text-zinc-400">
                Za izbrani filter ni zabeleženih zunanjih povezav.
              </div>
            ) : (
              <div className="border border-zinc-200/80  rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-200/80  bg-zinc-50  font-semibold text-zinc-500  font-mono text-[11px] uppercase tracking-wider">
                      <th className="p-3">Spletna domena / Vir</th>
                      <th className="p-3">Kategorija</th>
                      <th className="p-3 text-center">Št. citatov</th>
                      <th className="p-3 text-right">Priporočeni ukrep</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200/60 ">
                    {filteredSources.map((source, sIdx) => {
                      const badge = getCategoryBadge(source.category);
                      const isTargetDomain = source.category === 'target_site';

                      return (
                        <tr
                          key={sIdx}
                          className="hover:bg-zinc-50/80  transition-colors"
                        >
                          <td className="p-3">
                            <div className="flex items-center space-x-2">
                              <span className="font-bold text-zinc-900  font-mono">
                                {source.domain}
                              </span>
                              <a
                                href={source.url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-zinc-400 hover:text-zinc-950  transition-colors"
                                title="Odpri vir"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            </div>
                            <span className="text-[11px] text-zinc-400  truncate max-w-xs block font-mono">
                              {source.url}
                            </span>
                          </td>

                          <td className="p-3">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-medium border ${badge.bg}`}>
                              {badge.label}
                            </span>
                          </td>

                          <td className="p-3 text-center font-mono font-bold text-zinc-900 ">
                            {source.count}×
                          </td>

                          <td className="p-3 text-right">
                            {isTargetDomain ? (
                              <span className="inline-flex items-center space-x-1 text-emerald-600  font-semibold text-[11px]">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Vaš vir je citiran</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center space-x-1 text-zinc-950  font-medium text-[11px]">
                                <span>Pridobite prisotnost</span>
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: MENTION VS CITATION GAP */}
        {activeTab === 'gap' && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Box 1: Tekstovna omemba */}
              <div className="p-4 rounded-xl border border-zinc-200/80  bg-zinc-50/50  space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-zinc-900  text-sm">
                    Omenjen z imenom
                  </span>
                  <span className="font-black text-xl font-mono text-zinc-900 ">
                    {brandSoM}%
                  </span>
                </div>
                <p className="text-zinc-600  leading-relaxed">
                  AI iskalnik je vaše podjetje omenil v besedilu odgovora, kar pomeni, da pozna vaše storitve in vas uvršča med možne ponudnike.
                </p>
                <div className="text-[11px] text-zinc-500  pt-2 border-t border-zinc-200/60  font-mono">
                  Status: {brandSoM > 50 ? 'Stabilna prisotnost med ponudniki v panogi' : 'Priporočamo okrepiti prepoznavnost podjetja'}
                </div>
              </div>

              {/* Box 2: Vir citata */}
              <div className="p-4 rounded-xl border border-zinc-200 bg-zinc-50/80  space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-blue-950  text-sm">
                    Priporočen s klikljivo povezavo
                  </span>
                  <span className="font-black text-xl font-mono text-zinc-950 ">
                    {brandSourceRate}%
                  </span>
                </div>
                <p className="text-zinc-600  leading-relaxed">
                  AI iskalnik je v odgovoru stranki ponudil neposredno klikljivo povezavo do vaše spletne strani kot preverjen vir.
                </p>
                <div className="text-[11px] text-zinc-900  pt-2 border-t border-zinc-200 font-mono">
                  {brandSourceRate < brandSoM
                    ? `Razlika: AI vas sicer pozna in omenja, vendar povezave v ${brandSoM - brandSourceRate} % primerov ne pripne.`
                    : 'Odlično: Visoka stopnja neposrednih priporočil s povezavo.'}
                </div>
              </div>
            </div>

            {/* Princeton GEO Paper Insight Card */}
            <div className="p-4 rounded-xl border border-zinc-200/80  bg-white  space-y-2.5">
              <div className="font-bold text-zinc-900  flex items-center space-x-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 " />
                <span>Kako doseči, da AI vaši spletni strani doda neposredno povezavo:</span>
              </div>
              <ul className="list-disc pl-5 space-y-1.5 text-zinc-600  leading-relaxed">
                <li>
                  <strong className="text-zinc-800 ">Točne številke in podatki:</strong> Vključite točne cene, številke, garancijske pogoje in primerjave, ki jih AI modeli zlahka navedejo kot preverjena dejstva.
                </li>
                <li>
                  <strong className="text-zinc-800 ">Zunanja mnenja in ocene:</strong> AI iskalniki (ChatGPT, Gemini, Perplexity) še posebej zaupajo ocenam kupcev na neodvisnih platformah in forumih.
                </li>
                <li>
                  <strong className="text-zinc-800 ">Urejena struktura strani:</strong> Jasna vprašanja in odgovori (FAQ) ter urejena vizitka llms.txt omogočata AI iskalnikom takojšnje povezovanje na vašo stran.
                </li>
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
