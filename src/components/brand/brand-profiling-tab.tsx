'use client';

import React, { useState } from 'react';
import type { GEOScoreResult, BrandProfilingResult } from '@/lib/types';
import { BrandRadarChart } from './brand-radar-chart';
import {
  Fingerprint,
  RefreshCw,
  Quote,
  ShieldAlert,
  ArrowRight,
  TrendingUp,
  Info,
  ChevronDown,
  ChevronUp,
  Coins,
  CheckSquare,
  Sparkles,
} from 'lucide-react';

interface BrandProfilingTabProps {
  audit: GEOScoreResult;
  onProfileUpdated?: (updatedProfile: BrandProfilingResult) => void;
  onNavigateTab?: (tab: string) => void;
}

export function BrandProfilingTab({ audit, onProfileUpdated, onNavigateTab }: BrandProfilingTabProps) {
  const [profile, setProfile] = useState<BrandProfilingResult | undefined>(audit.brandProfile);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expandedAttr, setExpandedAttr] = useState<string | null>(null);

  const handleGenerateProfile = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/audit/profiling', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auditId: audit.id,
          fallbackAudit: {
            id: audit.id,
            brandName: audit.brandName,
            targetUrl: audit.targetUrl,
            industry: audit.industry,
            observations: audit.observations,
            crawlResult: audit.crawlResult,
            competitorLeaderboard: audit.competitorLeaderboard,
            locale: audit.locale,
          },
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Strežnik je vrnil napako (${res.status})`);
      }

      const data = await res.json();
      if (data.brandProfile) {
        setProfile(data.brandProfile);
        if (onProfileUpdated) onProfileUpdated(data.brandProfile);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Napaka pri generiranju profila znamke.');
    } finally {
      setIsLoading(false);
    }
  };

  // ─── EMPTY STATE (Light Mode, matching Open-GEO Clay cards) ───
  if (!profile) {
    return (
      <div className="surface-card rounded-2xl border border-zinc-200/90 bg-white p-8 sm:p-12 text-center shadow-xs max-w-2xl mx-auto my-4">
        <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200/80 text-blue-600 flex items-center justify-center mx-auto mb-4 shadow-2xs">
          <Fingerprint className="w-6 h-6" />
        </div>

        <h3 className="text-xl sm:text-2xl font-bold text-zinc-900 mb-2 tracking-tight">
          Sintetizirajte profil in narativ znamke
        </h3>

        <p className="text-sm text-zinc-600 max-w-lg mx-auto mb-5 leading-relaxed">
          Presezite suhoparen sentiment score. Iz vseh zbranih odgovorov AI iskalnikov izluščite točne atribute, ugovore modelov, primerjalni radar panoge in razkorak v zaznavi.
        </p>

        {/* Pricing / Credit Transparency Note */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-zinc-100/90 border border-zinc-200 text-xs text-zinc-600 font-medium mb-6">
          <Coins className="w-3.5 h-3.5 text-amber-500" />
          <span>Cena: <strong>1 kredit</strong> • Brezplačno vključeno ob polni analizi</span>
        </div>

        {errorMsg && (
          <div className="mb-6 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs max-w-md mx-auto">
            {errorMsg}
          </div>
        )}

        <div>
          <button
            type="button"
            onClick={handleGenerateProfile}
            disabled={isLoading}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition shadow-xs hover:shadow disabled:opacity-60 cursor-pointer"
          >
            {isLoading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                Sintetiziram profil znamke...
              </>
            ) : (
              <>
                <Fingerprint className="w-4 h-4" />
                Ustvari profil znamke (1 kredit)
              </>
            )}
          </button>
        </div>
      </div>
    );
  }

  const {
    categoryDimensions = [],
    brandDimensionScores = {},
    topAttributes = [],
    objections = [],
    perceptionGap,
    competitorsBenchmark = [],
    summaryNarrative,
  } = profile;

  return (
    <div className="space-y-6">
      {/* ─── Header & Summary Banner ─── */}
      <div
        className="surface-card rounded-2xl border border-zinc-200/90 bg-white p-6 shadow-xs"
        data-copilot-id="brand-summary-narrative"
        data-copilot-title="Profil znamke & Reputacijski narativ"
        data-copilot-section="Profil"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-100">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200/70 flex items-center justify-center text-blue-600">
                <Fingerprint className="w-4 h-4" />
              </div>
              <h2 className="text-xl font-bold text-zinc-900 tracking-tight">
                Profil znamke & Reputacijski narativ
              </h2>
            </div>
            <p className="text-xs text-zinc-500 mt-1">
              Objektivna slika tega, kaj AI iskalniki dejansko govorijo o vaši znamki, ko jo priporočajo ali primerjajo.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleGenerateProfile}
              disabled={isLoading}
              title="Ponovno sintetiziraj profil (1 kredit)"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-50 text-zinc-700 text-xs font-semibold border border-zinc-200 shadow-2xs transition disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-zinc-500 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{isLoading ? 'Analiziram...' : 'Osveži (1 kredit)'}</span>
            </button>
          </div>
        </div>

        {summaryNarrative && (
          <div className="mt-4 p-4 rounded-xl bg-blue-50/40 border border-blue-100">
            <div className="flex items-start gap-3">
              <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-zinc-800 leading-relaxed font-normal">
                {summaryNarrative}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* ─── Top Grid: Radar Benchmark & Associated Attributes ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Radar Chart */}
        <div
          className="lg:col-span-6 surface-card rounded-2xl border border-zinc-200/90 bg-white p-6 shadow-xs flex flex-col justify-between"
          data-copilot-id="brand-radar-benchmark"
          data-copilot-title="Primerjava znamke (Radar panoge)"
          data-copilot-section="Profil"
        >
          <div>
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-base font-bold text-zinc-900">
                Primerjava znamke (Radar panoge)
              </h3>
              <span className="text-[11px] text-zinc-500 font-mono">
                {categoryDimensions.length} dimenzij
              </span>
            </div>
            <p className="text-xs text-zinc-500 mb-4">
              Primerjava vaše znamke s konkurenti po ključnih kriterijih, ki jih AI modeli upoštevajo pri priporočanju.
            </p>
          </div>

          <div className="flex-1 flex items-center justify-center my-2">
            <BrandRadarChart
              brandName={audit.brandName || audit.targetUrl}
              categoryDimensions={categoryDimensions}
              brandScores={brandDimensionScores}
              competitorsBenchmark={competitorsBenchmark}
              size={360}
            />
          </div>

          <div className="text-[11px] text-zinc-500 text-center pt-3 border-t border-zinc-100">
            Kliknite na gumbe zgoraj za vklop/izklop posameznih konkurentov na grafu.
          </div>
        </div>

        {/* Right: How AI Describes Your Brand (Attributes) */}
        <div
          className="lg:col-span-6 surface-card rounded-2xl border border-zinc-200/90 bg-white p-6 shadow-xs flex flex-col justify-between"
          data-copilot-id="brand-associated-attributes"
          data-copilot-title="Kako AI opisuje vašo znamko (Povezane značilnosti)"
          data-copilot-section="Profil"
        >
          <div>
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-base font-bold text-zinc-900">
                Kako AI opisuje vašo znamko
              </h3>
              <span className="text-[11px] text-zinc-500 font-mono">
                {topAttributes.length} atributov
              </span>
            </div>
            <p className="text-xs text-zinc-500 mb-4">
              Vsak atribut predstavlja specifično lastnost, ki jo AI iskalniki konsistentno pripisujejo vaši ponudbi.
            </p>
          </div>

          <div className="space-y-3 flex-1">
            {topAttributes.map((attr) => {
              const isExpanded = expandedAttr === attr.id;
              const hasCitations = attr.citations && attr.citations.length > 0;

              return (
                <div
                  key={attr.id}
                  className="p-3.5 rounded-xl bg-zinc-50/70 border border-zinc-200/80 hover:border-zinc-300 transition"
                >
                  <div className="flex items-center justify-between gap-3 mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          attr.sentiment === 'positive'
                            ? 'bg-emerald-500'
                            : attr.sentiment === 'negative'
                            ? 'bg-rose-500'
                            : 'bg-amber-500'
                        }`}
                      />
                      <span className="text-xs sm:text-sm font-bold text-zinc-900 truncate">
                        {attr.name}
                      </span>
                      {attr.category && (
                        <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-zinc-200/60 text-zinc-600 font-medium">
                          {attr.category}
                        </span>
                      )}
                    </div>

                    <span className="text-xs font-mono font-bold text-blue-600 shrink-0">
                      {attr.linkagePercent}% povezava
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-1.5 bg-zinc-200/80 rounded-full overflow-hidden mb-2">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.max(5, Math.min(100, attr.linkagePercent))}%`,
                        backgroundColor:
                          attr.sentiment === 'positive'
                            ? '#10b981'
                            : attr.sentiment === 'negative'
                            ? '#f43f5e'
                            : '#f59e0b',
                      }}
                    />
                  </div>

                  <p className="text-xs text-zinc-600 leading-normal">
                    {attr.description}
                  </p>

                  {/* Expandable Citations */}
                  {hasCitations && (
                    <div className="mt-2 pt-2 border-t border-zinc-200/60">
                      <button
                        type="button"
                        onClick={() => setExpandedAttr(isExpanded ? null : attr.id)}
                        className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-800 font-medium transition cursor-pointer"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="w-3 h-3" />
                            Skrij citate AI ({attr.citations.length})
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-3 h-3" />
                            Ogled citatov AI modelov ({attr.citations.length})
                          </>
                        )}
                      </button>

                      {isExpanded && (
                        <div className="mt-2 space-y-2 pl-3 border-l-2 border-blue-400">
                          {attr.citations.map((c, cIdx) => (
                            <div key={cIdx} className="text-[11px] text-zinc-700 bg-white p-2 rounded-lg border border-zinc-200/70 shadow-2xs">
                              <p className="italic text-zinc-700">"{c.quote}"</p>
                              {c.engine && (
                                <span className="text-[10px] font-mono text-zinc-500 uppercase mt-0.5 inline-block">
                                  — Vir: {c.engine}
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ─── Middle Grid: Objections & Perception Gap ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: AI Objections */}
        <div
          className="lg:col-span-6 surface-card rounded-2xl border border-zinc-200/90 bg-white p-6 shadow-xs"
          data-copilot-id="brand-objections"
          data-copilot-title="Ugovori AI modelov ('Zakaj NE izbrati?')"
          data-copilot-section="Profil"
        >
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-500" />
              <h3 className="text-base font-bold text-zinc-900">
                Ugovori AI modelov ("Zakaj NE izbrati?")
              </h3>
            </div>
            <span className="text-[11px] text-zinc-500 font-mono">
              {objections.length} pomislekov
            </span>
          </div>
          <p className="text-xs text-zinc-500 mb-4">
            Pomisleki ali zadržki, ki jih AI izpostavi, ko uporabnik išče slabosti ali primerja ponudnike.
          </p>

          <div className="space-y-3.5">
            {objections.length === 0 ? (
              <div className="p-4 rounded-xl bg-zinc-50 text-center text-xs text-zinc-500 border border-zinc-200/70">
                AI modeli v testiranih poizvedbah niso izrazili izrazitih ugovorov.
              </div>
            ) : (
              objections.map((obj) => (
                <div
                  key={obj.id}
                  className="p-4 rounded-xl bg-amber-50/30 border border-amber-200/70 space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          obj.severity === 'high'
                            ? 'bg-rose-100 text-rose-800 border border-rose-200'
                            : obj.severity === 'medium'
                            ? 'bg-amber-100 text-amber-800 border border-amber-200'
                            : 'bg-zinc-100 text-zinc-700 border border-zinc-200'
                        }`}
                      >
                        {obj.severity === 'high'
                          ? 'Visoka resnost'
                          : obj.severity === 'medium'
                          ? 'Srednja resnost'
                          : 'Nizka resnost'}
                      </span>
                      <h4 className="text-xs sm:text-sm font-bold text-zinc-900 truncate">
                        {obj.title}
                      </h4>
                    </div>

                    {obj.frequencyPercent != null && (
                      <span className="text-[11px] font-mono text-zinc-500 shrink-0 font-medium">
                        {obj.frequencyPercent}% poizvedb
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-zinc-700 leading-relaxed">
                    {obj.aiReasoning}
                  </p>

                  {obj.evidenceQuotes && obj.evidenceQuotes.length > 0 && (
                    <div className="p-2.5 rounded-lg bg-white border border-amber-200/60 text-[11px] text-zinc-700 italic shadow-2xs">
                      <Quote className="w-3 h-3 text-amber-600 inline mr-1 -mt-1" />
                      "{obj.evidenceQuotes[0]}"
                    </div>
                  )}

                  {obj.recommendation && (
                    <div className="pt-2 border-t border-amber-200/50 flex items-start gap-2">
                      <ArrowRight className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <p className="text-[11px] text-emerald-900 leading-normal">
                        <strong className="font-semibold text-emerald-800">GEO priporočilo:</strong>{' '}
                        {obj.recommendation}
                      </p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Perception Gap */}
        <div
          className="lg:col-span-6 surface-card rounded-2xl border border-zinc-200/90 bg-white p-6 shadow-xs flex flex-col justify-between"
          data-copilot-id="brand-perception-gap"
          data-copilot-title="Razkorak v zaznavi (Perception Gap)"
          data-copilot-section="Profil"
        >
          <div>
            <div className="flex items-center gap-2 mb-1">
              <TrendingUp className="w-4 h-4 text-blue-600" />
              <h3 className="text-base font-bold text-zinc-900">
                Razkorak v zaznavi (Perception Gap)
              </h3>
            </div>
            <p className="text-xs text-zinc-500 mb-4">
              Primerjava med tem, kaj podjetje promovira na svoji spletni strani, in tistim, kar AI iskalniki dejansko poudarjajo.
            </p>
          </div>

          {perceptionGap ? (
            <div className="space-y-3.5 flex-1">
              <div className="p-3.5 rounded-xl bg-zinc-50/80 border border-zinc-200/70">
                <span className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider block mb-1.5">
                  Kaj znamka poudarja na spletu:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {perceptionGap.claimedStrengths.map((str, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg bg-white border border-zinc-200 text-zinc-800 text-xs font-medium shadow-2xs"
                    >
                      {str}
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200/60">
                <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block mb-1.5">
                  Kaj AI iskalniki dejansko govorijo:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {perceptionGap.aiActualStrengths.map((str, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-800 text-xs font-bold shadow-2xs"
                    >
                      {str}
                    </span>
                  ))}
                </div>
              </div>

              {perceptionGap.unrecognizedStrengths &&
                perceptionGap.unrecognizedStrengths.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-200/60">
                    <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider block mb-1">
                      Neprepoznane prednosti (Priložnost za vsebino):
                    </span>
                    <p className="text-xs text-zinc-600 mb-2 leading-relaxed">
                      Prednosti, ki jih oglašujete, vendar jih AI iskalniki ne zaznajo ali ne prenašajo naprej:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {perceptionGap.unrecognizedStrengths.map((str, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-amber-900 text-xs font-medium shadow-2xs"
                        >
                          {str}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

              {perceptionGap.gapSummary && (
                <div className="p-3 rounded-xl bg-zinc-100/70 border border-zinc-200/80 text-xs text-zinc-700 leading-relaxed">
                  <strong className="text-zinc-900">Ključna ugotovitev:</strong>{' '}
                  {perceptionGap.gapSummary}
                </div>
              )}
            </div>
          ) : (
            <div className="text-xs text-zinc-400 p-4 text-center">
              Podatki o razkoraku v zaznavi niso na voljo.
            </div>
          )}
        </div>
      </div>

      {/* ─── Bottom Grid: Benchmark Matrix Heatmap Table ─── */}
      {competitorsBenchmark.length > 0 && (
        <div
          className="surface-card rounded-2xl border border-zinc-200/90 bg-white p-6 shadow-xs overflow-hidden"
          data-copilot-id="brand-competitors-benchmark"
          data-copilot-title="Primerjalna matrika atributov (Znamka vs Konkurenti)"
          data-copilot-section="Profil"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-zinc-900">
                Primerjalna matrika atributov (Znamka vs Konkurenti)
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Pregledna matrika ocen (0–100) na vseh ključnih atributih panoge.
              </p>
            </div>
            <span className="text-xs text-zinc-500 font-mono">
              {competitorsBenchmark.length + 1} analiziranih subjektov
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 text-zinc-500 font-semibold uppercase tracking-wider text-[10px] bg-zinc-50/60">
                  <th className="py-2.5 px-3">Dimenzija / Atribut</th>
                  <th className="py-2.5 px-3 text-blue-700 font-bold bg-blue-50/60 rounded-t-lg">
                    {audit.brandName || 'Vaša znamka'} (Vi)
                  </th>
                  {competitorsBenchmark.map((comp) => (
                    <th key={comp.competitorName} className="py-2.5 px-3">
                      {comp.competitorName}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {categoryDimensions.map((dim) => {
                  const targetScore = brandDimensionScores[dim] ?? 50;

                  return (
                    <tr key={dim} className="hover:bg-zinc-50/70 transition">
                      <td className="py-2.5 px-3 font-semibold text-zinc-800">
                        {dim}
                      </td>
                      <td className="py-2.5 px-3 bg-blue-50/30">
                        <span className="inline-flex items-center justify-center font-mono font-bold text-blue-700 px-2 py-0.5 rounded-md bg-blue-100/70 border border-blue-200">
                          {targetScore}%
                        </span>
                      </td>
                      {competitorsBenchmark.map((comp) => {
                        const compScore = comp.scores[dim] ?? 50;
                        const isAhead = targetScore > compScore;

                        return (
                          <td key={comp.competitorName} className="py-2.5 px-3">
                            <span
                              className={`inline-flex items-center justify-center font-mono px-2 py-0.5 rounded-md ${
                                isAhead
                                  ? 'text-zinc-500 bg-zinc-100 border border-zinc-200/60'
                                  : 'text-zinc-900 bg-zinc-200/60 font-semibold border border-zinc-300/60'
                              }`}
                            >
                              {compScore}%
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── Actionable Execution Bridge ─── */}
      <div
        className="rounded-xl border border-zinc-200/90 bg-white p-5"
        data-copilot-id="brand-profiling-bridge"
        data-copilot-title="GEO Akcijski Most (Pretvorba v vsebino)"
        data-copilot-section="Profil"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-zinc-700" />
              <h3 className="text-sm font-bold text-zinc-950">
                Kako te ugotovitve pretvoriti v višjo GEO vidnost?
              </h3>
            </div>
            <p className="text-xs text-zinc-600 max-w-2xl leading-relaxed">
              Zgornji profil ni le diagnostika, temveč neposredna podlaga za vsebino. Vsak ugovor (objection) odpravite z namensko FAQ stranjo ali strukturiranimi podatki (Schema.org), šibke dimenzije na radar grafu pa naslovite z novimi primerjalnimi vsebinami.
            </p>
          </div>

          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('actions')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold transition cursor-pointer shrink-0"
            >
              <CheckSquare className="w-4 h-4" />
              <span>Odpri Akcijski načrt</span>
              <ArrowRight className="w-4 h-4 ml-0.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
