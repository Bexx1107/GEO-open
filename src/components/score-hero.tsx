'use client';

import React from 'react';
import {
  Globe,
  Download,
  CheckCircle2,
  AlertTriangle,
  MinusCircle,
  XCircle,
  TrendingUp,
  Award,
  FileText,
  ShieldCheck,
  ArrowLeft,
  Users,
  Code2,
  Cpu,
} from 'lucide-react';
import { GEOScoreResult, SupportedEngine } from '@/lib/types';
import { useTranslation } from '@/lib/i18n';
import { StatHelpTooltip } from '@/components/ui/stat-help-tooltip';
import { ChatGptLogo, GeminiLogo, PerplexityLogo, CopilotLogo } from '@/components/ui/brand-logos';

function formatEngineName(engine: string): string {
  const map: Record<string, string> = {
    chatgpt: 'ChatGPT',
    gemini: 'Gemini',
    perplexity: 'Perplexity',
    copilot: 'Copilot',
    claude: 'Claude',
    ollama: 'Ollama',
    google_aio: 'Google AIO',
    google_aimode: 'Google AI Mode',
  };
  return map[engine] || engine;
}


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

function EngineIcon({ engine }: { engine: string }) {
  if (engine === 'chatgpt') return <ChatGptLogo className="w-4 h-4 shrink-0 text-zinc-700" />;
  if (engine === 'gemini') return <GeminiLogo className="w-4 h-4 shrink-0" />;
  if (engine === 'perplexity') return <PerplexityLogo className="w-4 h-4 shrink-0 text-zinc-700" />;
  if (engine === 'copilot') return <CopilotLogo className="w-4 h-4 shrink-0" />;
  return <span className="w-2 h-2 rounded-full bg-zinc-400 shrink-0" />;
}

interface ScoreHeroProps {
  audit: GEOScoreResult;
  onOpenExport: () => void;
  onRerun?: () => void;
  onOpenReport?: () => void;
  onBack?: () => void;
  backLabel?: string;
  onSelectEngine?: (engine: SupportedEngine) => void;
}

export function ScoreHero({
  audit,
  onOpenExport,
  onOpenReport,
  onBack,
  backLabel,
  onSelectEngine,
}: ScoreHeroProps) {
  const { lang, t } = useTranslation();
  const isTrust =
    audit.auditArchetype === 'trust_reputation' ||
    audit.metadata?.auditArchetype === 'trust_reputation';

  const isTechnicalOnly =
    audit.isTechnicalOnly ||
    (audit.isSimulation && (!audit.observations || audit.observations.every((o) => !o.text)));

  const score = isTechnicalOnly
    ? Math.round(audit.technicalGeoScore ?? audit.technicalAudit?.overallScore ?? audit.geoScore)
    : Math.round(audit.geoScore);

  const getVerdict = (val: number) => {
    const isEn = lang === 'en';
    if (isTechnicalOnly) {
      if (val >= 80) return { label: isEn ? 'Excellent Technical Base' : 'Odlična tehnična osnova', textCol: 'text-emerald-700 ', bgCol: 'bg-emerald-50/80  border-emerald-200 ', stroke: '#10b981' };
      if (val >= 60) return { label: isEn ? 'Good Technical Readiness' : 'Dobra tehnična pripravljenost', textCol: 'text-blue-700 ', bgCol: 'bg-blue-50/80  border-blue-200 ', stroke: '#3b82f6' };
      if (val >= 40) return { label: isEn ? 'Optimizations Recommended' : 'Priporočene izboljšave', textCol: 'text-amber-700 ', bgCol: 'bg-amber-50/80  border-amber-200 ', stroke: '#f59e0b' };
      return { label: isEn ? 'Low Technical Readiness' : 'Nizka pripravljenost', textCol: 'text-rose-700 ', bgCol: 'bg-rose-50/80  border-rose-200 ', stroke: '#f43f5e' };
    }

    if (isTrust) {
      if (val >= 80) return { label: isEn ? 'Top Reputation & Trust' : 'Vrhunski ugled & zaupanje', textCol: 'text-emerald-700 ', bgCol: 'bg-emerald-50/80  border-emerald-200 ', stroke: '#10b981' };
      if (val >= 60) return { label: isEn ? 'Trusted Provider' : 'Zaupanja vreden ponudnik', textCol: 'text-blue-700 ', bgCol: 'bg-blue-50/80  border-blue-200 ', stroke: '#3b82f6' };
      if (val >= 40) return { label: isEn ? 'Mixed Reputation' : 'Mešan ugled / Opozorila', textCol: 'text-amber-700 ', bgCol: 'bg-amber-50/80  border-amber-200 ', stroke: '#f59e0b' };
      return { label: isEn ? 'Low Trust / Warnings' : 'Zaznana opozorila', textCol: 'text-rose-700 ', bgCol: 'bg-rose-50/80  border-rose-200 ', stroke: '#f43f5e' };
    }

    if (val >= 80) return { label: isEn ? 'Excellent Visibility' : 'Odlična vidnost v AI', textCol: 'text-emerald-700 ', bgCol: 'bg-emerald-50/80  border-emerald-200 ', stroke: '#10b981' };
    if (val >= 60) return { label: isEn ? 'Good Ranking' : 'Dobra uvrstitev', textCol: 'text-blue-700 ', bgCol: 'bg-blue-50/80  border-blue-200 ', stroke: '#3b82f6' };
    if (val >= 40) return { label: isEn ? 'Partial Presence' : 'Delna prisotnost', textCol: 'text-amber-700 ', bgCol: 'bg-amber-50/80  border-amber-200 ', stroke: '#f59e0b' };
    return { label: isEn ? 'Low Visibility' : 'Nizka vidnost', textCol: 'text-rose-700 ', bgCol: 'bg-rose-50/80  border-rose-200 ', stroke: '#f43f5e' };
  };

  const verdict = getVerdict(score);

  const engineSummary = (audit.enginesUsed || []).map((engine) => {
    const obsList = audit.observations.filter((o) => o.engine === engine);
    const citedCount = obsList.filter((o) => o.cited).length;
    const isCited = citedCount > 0;
    const escapedBrand = (audit.brandName || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const brandBoundaryRe = escapedBrand ? new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapedBrand}(?:$|[^\\p{L}\\p{N}])`, 'iu') : null;
    const mentionedCount = obsList.filter((o) => {
      if (o.aiJudgeResult) return Boolean(o.aiJudgeResult.isBrandMentioned);
      return o.status === 'success' && Boolean(brandBoundaryRe && brandBoundaryRe.test(o.text || ''));
    }).length;
    const isMentioned = mentionedCount > 0;
    const hasHedge = obsList.some((o) => o.hedgePhraseFound);

    let brandDot = 'bg-zinc-400';
    if (engine === 'chatgpt') brandDot = 'bg-emerald-500';
    if (engine === 'perplexity') brandDot = 'bg-teal-500';
    if (engine === 'gemini') brandDot = 'bg-blue-500';
    if (engine === 'copilot') brandDot = 'bg-sky-500';
    if (engine === 'claude') brandDot = 'bg-amber-500';
    if (engine === 'ollama') brandDot = 'bg-purple-500';
    if (engine === 'google_aio') brandDot = 'bg-rose-500';
    if (engine === 'google_aimode') brandDot = 'bg-violet-500';

    const hasError = obsList.length > 0 && obsList.every((o) => o.status === 'api_error' || o.status === 'missing_key');

    return {
      engine,
      brandDot,
      isCited,
      isMentioned,
      mentionedCount,
      obsCount: obsList.length || 1,
      hasHedge,
      hasError,
      ratio: isTechnicalOnly ? '—' : `${citedCount}/${obsList.length || 1}`,
    };
  });

  // SVG circular gauge math - 4.5px precision stroke
  const radius = 39;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  return (
    <div className="w-full space-y-4" data-tour="score-hero">
      <div className="rounded-xl border border-zinc-200/90 bg-white overflow-hidden">
        {/* Header Title Row */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-5 py-4 border-b border-zinc-200/80">
          <div className="space-y-1 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <CompanyFavicon name={audit.brandName} domain={audit.targetUrl} size={28} />
              <h1 className="text-xl sm:text-2xl font-bold text-zinc-950 tracking-tight">
                {audit.brandName}
              </h1>
              {isTechnicalOnly ? (
                <span className="text-[11px] px-2 py-0.5 rounded-md font-medium bg-zinc-100 text-zinc-700 border border-zinc-200/80">
                  {lang === 'en' ? 'Technical Audit' : 'Tehnični pregled'}
                </span>
              ) : isTrust ? (
                <span className="text-[11px] px-2 py-0.5 rounded-md font-medium bg-zinc-100 text-zinc-700 border border-zinc-200/80">
                  {lang === 'en' ? 'Trust & Reputation' : 'Ugled in zanesljivost'}
                </span>
              ) : (
                <span className="text-[11px] px-2 py-0.5 rounded-md font-medium bg-zinc-100 text-zinc-700 border border-zinc-200/80">
                  {lang === 'en' ? 'Organic Discovery' : 'Naravno iskanje'}
                </span>
              )}
              <span className={`text-[11px] px-2 py-0.5 rounded font-semibold ${verdict.bgCol} ${verdict.textCol}`}>
                {verdict.label}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-500 font-mono">
              <div className="flex items-center space-x-1.5">
                <Globe className="w-3.5 h-3.5 text-zinc-400" />
                <a
                  href={audit.targetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:underline text-zinc-700 "
                >
                  {audit.targetUrl}
                </a>
              </div>
              <span>•</span>
              <span>{new Date(audit.timestamp).toLocaleDateString(lang === 'en' ? 'en-US' : 'sl-SI')}</span>
              <span>•</span>
              <span
                className="inline-flex items-center space-x-1 text-zinc-600 font-sans text-[11px]"
                title={
                  isTechnicalOnly
                    ? 'Tehnični pregled kode, hitrosti in dostopnosti za AI robote'
                    : 'Celovito preverjanje v živih AI iskalnikih (ChatGPT, Gemini, Perplexity, Copilot)'
                }
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  {isTechnicalOnly
                    ? (lang === 'en' ? 'Tehnični pregled' : 'Tehnični pregled')
                    : (lang === 'en' ? `Polna AI analiza (${audit.enginesUsed?.length || 3} iskalniki)` : `Polna AI analiza (${audit.enginesUsed?.length || 3} iskalniki)`)}
                </span>
              </span>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start md:self-center">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl border border-zinc-200/90  bg-white  hover:bg-zinc-100  text-zinc-700  text-xs font-semibold shadow-2xs transition-all active:scale-[0.98] cursor-pointer"
                title={backLabel || (lang === 'en' ? 'Back to overview' : 'Nazaj na pregled')}
              >
                <ArrowLeft className="w-3.5 h-3.5 text-zinc-500" />
                <span>{t('common.back')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenExport}
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl border border-zinc-200/90  bg-white  hover:bg-zinc-100  text-zinc-800  text-xs font-semibold shadow-2xs transition-all active:scale-[0.98] cursor-pointer"
              title="Izvozi Schema.org JSON-LD & robots.txt predloge"
            >
              <Download className="w-3.5 h-3.5 text-zinc-500" />
              <span>{lang === 'en' ? 'Export SEO & Schema' : 'Izvozi Schema & SEO'}</span>
            </button>

            {onOpenReport && (
              <button
                type="button"
                onClick={onOpenReport}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white    text-xs font-bold shadow-sm transition-all active:scale-[0.98] cursor-pointer"
                title="Odpri profesionalno izvršno poročilo za stranko / PDF"
              >
                <FileText className="w-3.5 h-3.5 opacity-90" />
                <span>{lang === 'en' ? 'Executive Report' : 'Poročilo za naročnika'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Big Visual Gauge & Hairline-Divided Metric Cells */}
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-zinc-200/80 items-stretch">
          {/* Circular Score Gauge */}
          <div className="lg:col-span-5 flex items-center space-x-4 px-5 py-4">
            <div className="relative w-24 h-24 flex-shrink-0 flex items-center justify-center">
              <svg
                role="img"
                aria-label={`Skupna ocena vidnosti v AI: ${score} od 100 točk`}
                className="w-24 h-24 transform -rotate-90"
                viewBox="0 0 96 96"
              >
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  strokeWidth="4.5"
                  className="stroke-zinc-100 fill-none"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  strokeWidth="4.5"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  stroke={verdict.stroke}
                  className="fill-none transition-all duration-1000 ease-out"
                />
              </svg>
              <div className="absolute flex flex-col items-center justify-center text-center">
                <span className="text-3xl font-black text-zinc-950 num-mono tracking-tight">
                  {score}
                </span>
                <span className="text-[10px] text-zinc-400 font-semibold -mt-0.5">/ 100</span>
              </div>
            </div>

            <div className="space-y-1.5 min-w-0">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-zinc-900 tracking-tight whitespace-nowrap">
                    {isTrust ? 'Indeks zaupanja in ugleda' : 'Skupna ocena vidnosti'}
                  </span>
                  <span className="inline-flex items-center text-[11px] text-emerald-700 font-medium bg-emerald-50 border border-emerald-200/70 px-1.5 py-0.5 rounded-md">
                    Visoka zanesljivost
                  </span>
                </div>
                <div className="text-[11px] text-zinc-500 pt-0.5 leading-snug">
                  {isTechnicalOnly
                    ? '100 % pregled urejenosti spletne strani za AI iskalnike'
                    : isTrust
                    ? '40 % urejenost strani + 60 % ugled in izkušnje v AI'
                    : '30 % urejenost strani + 70 % dejanska priporočila AI'}
                </div>
              </div>

              {/* Informational Sub-scores (clean typography, NOT buttons) */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[11px] text-zinc-600">
                <div className="flex items-center space-x-1">
                  <span className="text-zinc-500">Urejenost strani:</span>
                  <span className="font-mono font-bold text-blue-600">
                    {Math.round(audit.technicalGeoScore ?? audit.technicalAudit?.overallScore ?? 80)}
                  </span>
                  <span className="text-[10px] text-zinc-400 font-normal">
                    ({isTechnicalOnly ? '100%' : isTrust ? '40%' : '30%'})
                  </span>
                </div>
                <span className="text-zinc-300 hidden sm:inline">•</span>
                <div className="flex items-center space-x-1">
                  <span className="text-zinc-500">{isTechnicalOnly ? 'AI poizvedbe:' : 'Priporočila AI:'}</span>
                  <span className="font-mono font-bold text-emerald-600">
                    {isTechnicalOnly
                      ? 'Preskočeno'
                      : Math.round(isTrust ? audit.trustMetrics?.trustScore ?? audit.liveVisibilityScore ?? audit.geoScore : audit.liveVisibilityScore ?? audit.geoScore)}
                  </span>
                  <span className="text-[10px] text-zinc-400 font-normal">
                    ({isTechnicalOnly ? '0%' : isTrust ? '60%' : '70%'})
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 4 Pillar Cells — borderless hairline-divided (zero nested boxes) */}
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-zinc-200/80">
            {isTechnicalOnly ? (
              <>
                {/* 1. Dostop za AI robote */}
                <div className="p-3 rounded-xl border border-zinc-200/70 bg-zinc-50/50 space-y-1.5 cursor-default">
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="font-semibold text-zinc-700 truncate">Dostop za AI</span>
                      <StatHelpTooltip
                        content={{
                          title: 'Dostop za AI robote',
                          meaning: 'Preveri, ali vaša spletna stran dovoli obisk spletnim robotom, ki zbirajo podatke za ChatGPT, Gemini in Perplexity.',
                          importance: 'Če je dostop blokiran, umetna inteligenca ne more prebrati vaše vsebine in vas strankam ne more priporočiti.',
                          goodBenchmark: 'Cilj je 100 % nemoten dostop za vse vodilne iskalnike.',
                        }}
                      />
                    </div>
                    <span className="p-1 rounded-md bg-blue-100/70 text-blue-700 shrink-0">
                      <ShieldCheck className="w-3 h-3" />
                    </span>
                  </div>
                  <div className="text-2xl font-black text-zinc-950 num-mono tracking-tight">
                    {audit.technicalAudit?.pillars.find((p) => p.id === 'bot_access')?.score ?? 70}%
                  </div>
                  <div className="w-full bg-zinc-200/70 h-1.5 rounded-full overflow-hidden" style={{ borderRadius: 9999 }}>
                    <div
                      className="bg-blue-500 h-full transition-all duration-700"
                      style={{
                        width: `${audit.technicalAudit?.pillars.find((p) => p.id === 'bot_access')?.score ?? 70}%`,
                        borderRadius: (audit.technicalAudit?.pillars.find((p) => p.id === 'bot_access')?.score ?? 70) >= 99 ? 9999 : '0 9999px 9999px 0',
                      }}
                    />
                  </div>
                </div>

                {/* 2. Indeksacija, Sitemap & Hitrost */}
                {(() => {
                  const idxScore = audit.technicalAudit?.pillars.find((p) => p.id === 'crawl_indexability' || p.id === 'llms_txt')?.score ?? 0;
                  return (
                    <div className="p-3 rounded-xl border border-zinc-200/70 bg-zinc-50/50 space-y-1.5 cursor-default">
                      <div className="flex items-center justify-between text-[11px]">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="font-semibold text-zinc-700 truncate">Indeksacija &amp; SEO</span>
                          <StatHelpTooltip
                            content={{
                              title: 'Indeksacija, Sitemap & Hitrost (SEO)',
                              meaning: 'Preverja veljaven /sitemap.xml, naslov in meta opis, OpenGraph oznake, semantični HTML ter odzivni čas strežnika.',
                              importance: 'Google AI Overviews in sodobni AI iskalniki za pridobivanje dejstev uporabljajo jedrne spletne SEO indekse.',
                              goodBenchmark: 'Cilj je nad 75 % (urejen sitemap, meta oznake in hiter odziv pod 1.2 s).',
                            }}
                          />
                        </div>
                        <span className="p-1 rounded-md bg-emerald-100/70 text-emerald-700 shrink-0">
                          <FileText className="w-3 h-3" />
                        </span>
                      </div>
                      <div className="text-2xl font-black text-zinc-950 num-mono tracking-tight">
                        {idxScore}%
                      </div>
                      <div className="w-full bg-zinc-200/70 h-1.5 rounded-full overflow-hidden" style={{ borderRadius: 9999 }}>
                        <div
                          className="bg-emerald-500 h-full transition-all duration-700"
                          style={{
                            width: `${idxScore}%`,
                            borderRadius: idxScore >= 99 ? 9999 : '0 9999px 9999px 0',
                          }}
                        />
                      </div>
                    </div>
                  );
                })()}

                {/* 3. Označeni podatki (Schema) */}
                <div className="p-3 rounded-xl border border-zinc-200/70 bg-zinc-50/50 space-y-1.5 cursor-default">
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="font-semibold text-zinc-700 truncate">Oznake podjetja</span>
                      <StatHelpTooltip
                        content={{
                          title: 'Označeni podatki podjetja (Schema)',
                          meaning: 'Standardne oznake v kodi vaše strani, ki iskalnikom potrdijo vaš uradni naslov, telefon, delovni čas in storitve.',
                          importance: 'Zagotavljajo, da AI strankam posreduje točne kontaktne podatke in ne zameša vašega podjetja s kom drugim.',
                          goodBenchmark: 'Cilj je vsaj 80 % pokritost ključnih podatkov.',
                        }}
                      />
                    </div>
                    <span className="p-1 rounded-md bg-amber-100/70 text-amber-700 shrink-0">
                      <Code2 className="w-3 h-3" />
                    </span>
                  </div>
                  <div className="text-2xl font-black text-zinc-950 num-mono tracking-tight">
                    {audit.technicalAudit?.pillars.find((p) => p.id === 'schema_entities')?.score ?? 50}%
                  </div>
                  <div className="w-full bg-zinc-200/70 h-1.5 rounded-full overflow-hidden" style={{ borderRadius: 9999 }}>
                    <div
                      className="bg-amber-500 h-full transition-all duration-700"
                      style={{
                        width: `${audit.technicalAudit?.pillars.find((p) => p.id === 'schema_entities')?.score ?? 50}%`,
                        borderRadius: (audit.technicalAudit?.pillars.find((p) => p.id === 'schema_entities')?.score ?? 50) >= 99 ? 9999 : '0 9999px 9999px 0',
                      }}
                    />
                  </div>
                </div>

                {/* 4. Čitljivost besedila */}
                <div className="p-3 rounded-xl border border-zinc-200/70 bg-zinc-50/50 space-y-1.5 cursor-default">
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="font-semibold text-zinc-700 truncate">Čitljivost za AI</span>
                      <StatHelpTooltip
                        content={{
                          title: 'Čitljivost besedila za AI',
                          meaning: 'Delež koristnega in čistega besedila na strani v primerjavi s tehnično kodo, oglasi in praznim prostorom.',
                          importance: 'Čistejše kot je besedilo, lažje ga umetna inteligenca prebere in pravilno povzame stranki.',
                          goodBenchmark: 'Vsaj 60 % je dobro, nad 75 % pa odlično.',
                        }}
                      />
                    </div>
                    <span className="p-1 rounded-md bg-purple-100/70 text-purple-700 shrink-0">
                      <Cpu className="w-3 h-3" />
                    </span>
                  </div>
                  <div className="text-2xl font-black text-zinc-950 num-mono tracking-tight">
                    {audit.technicalAudit?.pillars.find((p) => p.id === 'rag_purity')?.score ?? 40}%
                  </div>
                  <div className="w-full bg-zinc-200/70 h-1.5 rounded-full overflow-hidden" style={{ borderRadius: 9999 }}>
                    <div
                      className="bg-purple-500 h-full transition-all duration-700"
                      style={{
                        width: `${audit.technicalAudit?.pillars.find((p) => p.id === 'rag_purity')?.score ?? 40}%`,
                        borderRadius: (audit.technicalAudit?.pillars.find((p) => p.id === 'rag_purity')?.score ?? 40) >= 99 ? 9999 : '0 9999px 9999px 0',
                      }}
                    />
                  </div>
                </div>
              </>
            ) : isTrust ? (
              <>
                {/* 1. Indeks zaupanja */}
                <div className="p-3 rounded-xl border border-zinc-200/70 bg-zinc-50/50 space-y-1.5 cursor-default">
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="font-semibold text-zinc-700 truncate">Indeks zaupanja</span>
                      <StatHelpTooltip
                        content={{
                          title: 'Indeks zaupanja v podjetje',
                          meaning: 'Ocena, kako zanesljivo, varno in preverjeno vaše podjetje deluje v odgovorih umetne inteligence.',
                          importance: 'Stranke v AI pogosto vprašajo: "Ali je to podjetje zanesljivo?". Visoka ocena pomeni več zaupanja in več povpraševanj.',
                          goodBenchmark: 'Nad 75 % pomeni, da AI vaše podjetje ocenjuje kot zelo varno in priporočljivo.',
                        }}
                      />
                    </div>
                    <span className="p-1 rounded-md bg-emerald-100/70 text-emerald-700 shrink-0">
                      <ShieldCheck className="w-3 h-3" />
                    </span>
                  </div>
                  <div className="text-2xl font-black text-zinc-950 num-mono tracking-tight">
                    {audit.trustMetrics?.trustScore ?? Math.round(audit.geoScore)}%
                  </div>
                  <div className="w-full bg-zinc-200/70 h-1.5 rounded-full overflow-hidden" style={{ borderRadius: 9999 }}>
                    <div
                      className="bg-emerald-500 h-full transition-all duration-700"
                      style={{
                        width: `${audit.trustMetrics?.trustScore ?? Math.round(audit.geoScore)}%`,
                        borderRadius: (audit.trustMetrics?.trustScore ?? Math.round(audit.geoScore)) >= 99 ? 9999 : '0 9999px 9999px 0',
                      }}
                    />
                  </div>
                </div>

                {/* 2. Pozitivno mnenje */}
                <div className="p-3 rounded-xl border border-zinc-200/70 bg-zinc-50/50 space-y-1.5 cursor-default">
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="font-semibold text-zinc-700 truncate">Pozitivno mnenje</span>
                      <StatHelpTooltip
                        content={{
                          title: 'Pozitivno mnenje AI modelov',
                          meaning: 'Kakšen ton uporablja umetna inteligenca, ko opisuje vaše storitve (pohvale, priporočila, zadovoljstvo strank).',
                          importance: 'Pozitiven ton neposredno vpliva na odločitev stranke za nakup ali klic.',
                          goodBenchmark: 'Cilj je več kot 80 % pozitivnih ali nevtralno-strokovnih omemb.',
                        }}
                      />
                    </div>
                    <span className="p-1 rounded-md bg-blue-100/70 text-blue-700 shrink-0">
                      <TrendingUp className="w-3 h-3" />
                    </span>
                  </div>
                  <div className="text-2xl font-black text-zinc-950 num-mono tracking-tight">
                    {audit.trustMetrics?.positiveSentimentPercent ?? 85}%
                  </div>
                  <div className="w-full bg-zinc-200/70 h-1.5 rounded-full overflow-hidden" style={{ borderRadius: 9999 }}>
                    <div
                      className="bg-blue-500 h-full transition-all duration-700"
                      style={{
                        width: `${audit.trustMetrics?.positiveSentimentPercent ?? 85}%`,
                        borderRadius: (audit.trustMetrics?.positiveSentimentPercent ?? 85) >= 99 ? 9999 : '0 9999px 9999px 0',
                      }}
                    />
                  </div>
                </div>

                {/* 3. Tveganja in pritožbe */}
                <div className="p-3 rounded-xl border border-zinc-200/70 bg-zinc-50/50 space-y-1.5 cursor-default">
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="font-semibold text-zinc-700 truncate">Varnost ugleda</span>
                      <StatHelpTooltip
                        content={{
                          title: 'Varnost ugleda pred pritožbami',
                          meaning: 'Preverja, ali se v odgovorih AI pojavljajo omembe reklamacij, zamud pri dostavi ali negativnih izkušenj.',
                          importance: 'Če AI zazna veliko pritožb, vas bo strankam odsvetoval ali dodal opozorilo.',
                          goodBenchmark: 'Cilj je 0 zaznanih tveganj.',
                        }}
                      />
                    </div>
                    <span className="p-1 rounded-md bg-amber-100/70 text-amber-700 shrink-0">
                      <AlertTriangle className="w-3 h-3" />
                    </span>
                  </div>
                  <div className="text-2xl font-black text-zinc-950 num-mono tracking-tight">
                    {(audit.trustMetrics?.riskCount || 0) === 0 ? 'Varno' : `${audit.trustMetrics?.riskCount} opoz.`}
                  </div>
                  <div className="text-[10px] text-zinc-400 font-mono truncate">
                    {(audit.trustMetrics?.riskCount || 0) === 0
                      ? 'Brez pritožb v AI'
                      : `${audit.trustMetrics?.riskCount} opozoril v odgovorih`}
                  </div>
                </div>

                {/* 4. Mnenja na portalih */}
                <div className="p-3 rounded-xl border border-zinc-200/70 bg-zinc-50/50 space-y-1.5 cursor-default">
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="font-semibold text-zinc-700 truncate">Viri zaupanja</span>
                      <StatHelpTooltip
                        content={{
                          title: 'Mnenja na slovenskih portalih',
                          meaning: 'Kolikokrat se AI pri ocenjevanju vašega podjetja opira na neodvisna mnenja z forumov in primerjalnikov.',
                          importance: 'Umetna inteligenca zelo verjame resničnim izkušnjam uporabnikov na spletu.',
                          goodBenchmark: 'Prisotnost na uglednih slovenskih portalih dvigne verodostojnost.',
                        }}
                      />
                    </div>
                    <span className="p-1 rounded-md bg-purple-100/70 text-purple-700 shrink-0">
                      <Users className="w-3 h-3" />
                    </span>
                  </div>
                  <div className="text-2xl font-black text-zinc-950 num-mono tracking-tight">
                    {audit.trustMetrics?.forumCitationCount ?? 0}
                  </div>
                  <div className="text-[10px] text-zinc-400 font-mono truncate">
                    Slo-Tech, Med.Over, ZPS
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* 1. Prisotnost v AI */}
                {(() => {
                  const somPct = Math.min(100, Math.max(0, Math.round(audit.shareOfModel ?? audit.citationRate)));
                  return (
                    <div className="px-4 py-4 flex flex-col justify-between gap-2 cursor-default">
                      <div className="flex items-center justify-between gap-1 text-[11px]">
                        <span className="font-medium text-zinc-500 truncate">Prisotnost v AI</span>
                        <StatHelpTooltip
                          content={{
                            title: 'Prisotnost v AI odgovorih',
                            meaning: 'V kolikšnem odstotku vseh preizkušenih vprašanj vas AI odgovori sploh omenijo (ne glede na mesto na seznamu).',
                            importance: 'Pokaže dejansko pokritost: kolikokrat kupec sploh izve za vaše podjetje, ko povpraša AI.',
                            goodBenchmark: 'Nad 50 % je močna prisotnost na konkurenčnem trgu.',
                          }}
                        />
                      </div>
                      <div className="text-2xl font-bold text-zinc-950 num-mono tracking-tight">
                        {somPct}%
                      </div>
                      <div className="w-full bg-zinc-100 h-1 rounded-full overflow-hidden">
                        <div className="bg-zinc-900 h-full rounded-full" style={{ width: `${somPct}%` }} />
                      </div>
                    </div>
                  );
                })()}

                {/* 2. Prva izbira (#1 Win Rate) */}
                {(() => {
                  const winPct = Math.min(100, Math.max(0, Math.round(audit.winRate ?? 0)));
                  return (
                    <div className="px-4 py-4 flex flex-col justify-between gap-2 cursor-default">
                      <div className="flex items-center justify-between gap-1 text-[11px]">
                        <span className="font-medium text-zinc-500 truncate">Prva izbira (#1)</span>
                        <StatHelpTooltip
                          content={{
                            title: 'Delež prvih mest (#1 Win Rate)',
                            meaning: 'Odstotek vseh preizkušenih vprašanj, kjer vas umetna inteligenca izrecno postavi na 1. mesto kot glavno priporočilo.',
                            importance: 'Večina uporabnikov najprej klikne ali kontaktira prvega ponudnika, ki ga predlaga AI.',
                            goodBenchmark: 'Nad 20 % prvih mest pomeni izrazito prednost pred konkurenco.',
                          }}
                        />
                      </div>
                      <div className="text-2xl font-bold text-zinc-950 num-mono tracking-tight">
                        {winPct}%
                      </div>
                      <div className="w-full bg-zinc-100 h-1 rounded-full overflow-hidden">
                        <div className="bg-zinc-900 h-full rounded-full" style={{ width: `${winPct}%` }} />
                      </div>
                    </div>
                  );
                })()}

                {/* 3. Zanesljivost virov */}
                {(() => {
                  const citQuality = Math.min(100, Math.max(0, Math.round(audit.citationQuality)));
                  const isGood = citQuality >= 70;
                  return (
                    <div className="px-4 py-4 flex flex-col justify-between gap-2 cursor-default">
                      <div className="flex items-center justify-between gap-1 text-[11px]">
                        <span className="font-medium text-zinc-500 truncate">Zanesljivost virov</span>
                        <StatHelpTooltip
                          content={{
                            title: 'Zanesljivost podatkov in virov',
                            meaning: 'Ali umetna inteligenca črpa podatke neposredno iz vaše uradne spletne strani ali pa si informacije le izmišljuje.',
                            importance: 'Preprečuje napačne navedbe vaših cen, delovnega časa in ponudbe pred strankami.',
                            goodBenchmark: 'Nad 70 % zagotavlja točne in preverjene odgovore.',
                          }}
                        />
                      </div>
                      <div className="text-2xl font-bold text-zinc-950 num-mono tracking-tight">
                        {citQuality}%
                      </div>
                      <div className="w-full bg-zinc-100 h-1 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${isGood ? 'bg-emerald-600' : 'bg-amber-500'}`}
                          style={{ width: `${citQuality}%` }}
                        />
                      </div>
                    </div>
                  );
                })()}

                {/* 4. Moč v panogi */}
                {(() => {
                  const compPct = Math.min(100, Math.max(0, Math.round(audit.competitiveStanding)));
                  return (
                    <div className="px-4 py-4 flex flex-col justify-between gap-2 cursor-default">
                      <div className="flex items-center justify-between gap-1 text-[11px]">
                        <span className="font-medium text-zinc-500 truncate">Moč v panogi</span>
                        <StatHelpTooltip
                          content={{
                            title: 'Moč v primerjavi s tekmeci',
                            meaning: 'Primerjava vaše uvrstitve z neposrednimi tekmeci. Pove, ali vas AI postavlja pred konkurente ali za njimi.',
                            importance: 'Če vas AI predlaga pred tekmeci, stranke najprej pokličejo vas.',
                            goodBenchmark: 'Nad 60 % pomeni vodilni položaj v vaši panogi.',
                          }}
                        />
                      </div>
                      <div className="text-2xl font-bold text-zinc-950 num-mono tracking-tight">
                        {compPct}%
                      </div>
                      <div className="w-full bg-zinc-100 h-1 rounded-full overflow-hidden">
                        <div className="bg-blue-600 h-full rounded-full" style={{ width: `${compPct}%` }} />
                      </div>
                    </div>
                  );
                })()}
              </>
            )}
          </div>
        </div>

        {/* Engine status strip — clean hairline-divided cells */}
        <div className="border-t border-zinc-200/80 bg-zinc-50/40">
          <div className={`grid grid-cols-1 ${engineSummary.length === 3 ? 'sm:grid-cols-3' : engineSummary.length === 2 ? 'sm:grid-cols-2' : engineSummary.length >= 5 ? 'sm:grid-cols-3 md:grid-cols-5' : 'sm:grid-cols-4'} divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80`}>
            {engineSummary.map((item) => (
              <button
                type="button"
                key={item.engine}
                onClick={() => onSelectEngine?.(item.engine as SupportedEngine)}
                className="px-4 py-3 flex items-center justify-between text-xs hover:bg-white transition-colors cursor-pointer text-left w-full group"
                title={
                  !isTechnicalOnly && !item.hasError && !item.isCited && item.isMentioned
                    ? `${formatEngineName(item.engine)}: Znamka je omenjena (${item.mentionedCount}×), vendar brez aktivnega priporočila (0/${item.obsCount}). Kliknite za podrobnosti.`
                    : `Kliknite za ogled odgovorov modela ${formatEngineName(item.engine)}`
                }
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <EngineIcon engine={item.engine} />
                  <div className="min-w-0">
                    <span className="font-semibold text-zinc-950 truncate block">
                      {formatEngineName(item.engine)}
                    </span>
                    <div className="text-[11px] text-zinc-500 truncate">
                      {isTechnicalOnly
                        ? 'Tehnični pregled'
                        : item.hasError
                        ? 'Ni odziva'
                        : item.isCited
                        ? 'Priporočeno'
                        : item.isMentioned
                        ? `Pasivna omemba (${item.mentionedCount}×)`
                        : 'Ni omembe'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isTechnicalOnly ? (
                    <span className="text-[10px] text-zinc-400 font-mono">—</span>
                  ) : (
                    <>
                      {item.hasError ? (
                        <XCircle className="w-3.5 h-3.5 text-rose-500" />
                      ) : item.isCited ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      ) : item.isMentioned ? (
                        <MinusCircle className="w-3.5 h-3.5 text-slate-400" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-zinc-300" />
                      )}
                      <span className="font-mono text-xs font-semibold text-zinc-900 tabular-nums">
                        {item.ratio}
                      </span>
                    </>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}