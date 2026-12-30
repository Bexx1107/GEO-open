'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Printer,
  FileSpreadsheet,
  Globe,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  XCircle,
} from 'lucide-react';
import type { GEOScoreResult, AgencySettings, CompanyProfile, SupportedEngine } from '@/lib/types';
import { isExternalWebCitation } from '@/lib/analytics/aggregate';
import { GeoLogo } from '@/components/ui/geo-logo';
import { ChatGptLogo, GeminiLogo, PerplexityLogo, CopilotLogo } from '@/components/ui/brand-logos';
import { exportScanHistoryToCsv, downloadCsvFile } from '@/lib/analytics/export';
import { formatDate, formatDateTime, gradeFromScore } from '@/lib/analytics/format';

interface ExecutivePortfolioReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  audits: GEOScoreResult[];
  brandName?: string;
  company?: CompanyProfile | null;
  agencySettings?: AgencySettings;
  isCopilotOpen?: boolean;
}

const ENGINE_LABELS: Record<string, string> = {
  chatgpt: 'ChatGPT',
  perplexity: 'Perplexity',
  gemini: 'Gemini',
  copilot: 'Copilot',
  claude: 'Claude',
  ollama: 'Ollama',
};

function fmtEngine(id: string): string {
  return ENGINE_LABELS[id.toLowerCase()] || id;
}

function pluralMeritev(n: number): string {
  const m = Math.abs(n) % 100;
  if (m === 1) return 'meritev';
  if (m === 2) return 'meritvi';
  if (m === 3 || m === 4) return 'meritve';
  return 'meritev';
}

function pluralTocka(n: number): string {
  const m = Math.abs(n) % 100;
  if (m === 1) return 'točka';
  if (m === 2) return 'točki';
  if (m === 3 || m === 4) return 'točke';
  return 'točk';
}

function EngineMark({ engine, sizeClass = 'w-4 h-4' }: { engine: string; sizeClass?: string }) {
  const id = engine.toLowerCase();
  if (id === 'chatgpt') return <ChatGptLogo className={`${sizeClass} shrink-0`} />;
  if (id === 'gemini') return <GeminiLogo className={`${sizeClass} shrink-0`} />;
  if (id === 'perplexity') return <PerplexityLogo className={`${sizeClass} shrink-0`} />;
  if (id === 'copilot') return <CopilotLogo className={`${sizeClass} shrink-0`} />;
  if (id === 'claude') {
    return (
      <span
        title="Claude"
        className={`${sizeClass} rounded bg-zinc-900 text-white font-mono text-[9px] font-bold inline-flex items-center justify-center shrink-0`}
      >
        C
      </span>
    );
  }
  return (
    <span
      title={fmtEngine(id)}
      className={`${sizeClass} rounded bg-zinc-200 text-zinc-800 font-mono text-[9px] font-bold inline-flex items-center justify-center shrink-0`}
    >
      {fmtEngine(id).slice(0, 1)}
    </span>
  );
}

function CircularScoreRing({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = 27;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - clamped / 100);
  return (
    <svg width="68" height="68" viewBox="0 0 68 68" className="shrink-0">
      <circle cx="34" cy="34" r={r} fill="none" stroke="#e4e4e7" strokeWidth="5.5" />
      <circle
        cx="34"
        cy="34"
        r={r}
        fill="none"
        stroke="#09090b"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        transform="rotate(-90 34 34)"
      />
      <text
        x="34"
        y="36"
        textAnchor="middle"
        fontSize="16"
        fontWeight="800"
        fill="#09090b"
        fontFamily="ui-monospace, SFMono-Regular, monospace"
      >
        {clamped}
      </text>
      <text
        x="34"
        y="47"
        textAnchor="middle"
        fontSize="7.5"
        fontWeight="600"
        fill="#71717a"
        fontFamily="ui-monospace, SFMono-Regular, monospace"
      >
        /100
      </text>
    </svg>
  );
}

function PortfolioTrendChart({
  audits,
}: {
  audits: { label: string; score: number; som: number }[];
}) {
  if (audits.length < 2) return null;
  const pts = audits.slice(-10);
  const w = 680;
  const h = 128;
  const padL = 32;
  const padR = 24;
  const padT = 16;
  const padB = 24;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const toX = (i: number) =>
    pts.length === 1 ? padL + innerW / 2 : padL + (i / (pts.length - 1)) * innerW;
  const toY = (v: number) => padT + innerH - (Math.max(0, Math.min(100, v)) / 100) * innerH;

  const scorePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)},${toY(p.score).toFixed(1)}`).join(' ');
  const somPath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)},${toY(p.som).toFixed(1)}`).join(' ');

  return (
    <div className="border border-zinc-200 rounded-lg p-3 bg-white">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-600">
          Gibanje GEO ocene in deleža priporočil skozi meritve
        </span>
        <div className="flex items-center gap-3 text-[10px] font-mono text-zinc-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-zinc-950 inline-block" />
            GEO ocena
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 border-t border-dashed border-slate-500 inline-block" />
            Delež priporočil (SoM)
          </span>
        </div>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[112px] overflow-visible">
        {[0, 50, 100].map((tick) => (
          <g key={tick}>
            <line
              x1={padL}
              y1={toY(tick)}
              x2={w - padR}
              y2={toY(tick)}
              stroke="#f4f4f5"
              strokeWidth="1"
            />
            <text
              x={padL - 6}
              y={toY(tick) + 3}
              textAnchor="end"
              fontSize="8.5"
              fill="#a1a1aa"
              fontFamily="ui-monospace, monospace"
            >
              {tick}
            </text>
          </g>
        ))}

        <path d={somPath} fill="none" stroke="#64748b" strokeWidth="1.5" strokeDasharray="4 3" />
        <path d={scorePath} fill="none" stroke="#09090b" strokeWidth="2.2" />

        {pts.map((p, i) => {
          const x = toX(i);
          const yS = toY(p.score);
          const yM = toY(p.som);
          return (
            <g key={i}>
              <circle cx={x} cy={yM} r="2.8" fill="#ffffff" stroke="#64748b" strokeWidth="1.5" />
              <circle cx={x} cy={yS} r="3.4" fill="#09090b" />
              <text
                x={x}
                y={Math.max(10, yS - 7)}
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="700"
                fill="#09090b"
                fontFamily="ui-monospace, monospace"
              >
                {p.score}
              </text>
              <text
                x={x}
                y={h - 5}
                textAnchor="middle"
                fontSize="8"
                fill="#71717a"
                fontFamily="ui-monospace, monospace"
              >
                {p.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function ExecutivePortfolioReportModal({
  isOpen,
  onClose,
  audits,
  brandName: passedBrandName,
  company,
  agencySettings,
  isCopilotOpen,
}: ExecutivePortfolioReportModalProps) {
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [faviconFailed, setFaviconFailed] = useState(false);
  const [agencyLogoFailed, setAgencyLogoFailed] = useState(false);
  React.useEffect(() => { setAgencyLogoFailed(false); }, [agencySettings?.agencyLogoUrl]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen || !audits.length || !mounted) return null;

  // Chronological sort: oldest to newest
  const sorted = [...audits].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
  );

  const baselineAudit = sorted[0];
  const latestAudit = sorted[sorted.length - 1];

  const brandName =
    company?.name ||
    passedBrandName ||
    latestAudit.brandName ||
    'Portfelj Naročnika';

  const domain =
    company?.domain ||
    latestAudit.targetUrl.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');

  const agencyTitle = agencySettings?.agencyName || 'GEO-open';
  const agencyContactLine = [agencySettings?.agencyWebsite, agencySettings?.agencyEmail].filter(Boolean).join(' · ');
  const hasCustomAgencyName = Boolean(
    agencySettings?.agencyName?.trim() &&
    !/^geoo(\.si)?$/i.test(agencySettings.agencyName.trim())
  );
  const agencyInitials = (() => {
    const words = agencyTitle.trim().split(/[\s.\-_]+/).filter(Boolean);
    if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
    return agencyTitle.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'AG';
  })();
  const renderAgencyMark = (size: number) => {
    if (agencySettings?.agencyLogoUrl && !agencyLogoFailed) {
      return (
        <img
          src={agencySettings.agencyLogoUrl}
          alt={agencyTitle}
          onError={() => setAgencyLogoFailed(true)}
          style={{ height: size }}
          className="w-auto max-w-[80px] object-contain shrink-0"
        />
      );
    }
    if (hasCustomAgencyName) {
      return (
        <span
          style={{ width: size, height: size, fontSize: Math.max(8, Math.round(size * 0.45)) }}
          className="inline-flex items-center justify-center rounded bg-zinc-900 text-white font-bold shrink-0"
        >
          {agencyInitials}
        </span>
      );
    }
    return <GeoLogo size={size} className="shrink-0" />;
  };
  const initials = brandName
    .split(/\s+/)
    .map((w) => w[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'GE';

  // Aggregate Core Metrics
  const latestScore = Math.round(latestAudit.geoScore);
  const baselineScore = Math.round(baselineAudit.geoScore);
  const scoreDelta = latestScore - baselineScore;

  const latestSom = Math.round(latestAudit.shareOfModel ?? latestAudit.citationRate ?? 0);
  const avgSom = Math.round(
    sorted.reduce((sum, a) => sum + (a.shareOfModel ?? a.citationRate ?? 0), 0) /
      sorted.length,
  );

  const latestWinRate = Math.round(
    typeof latestAudit.winRate === 'number' ? latestAudit.winRate : latestSom > 60 ? 45 : 15,
  );
  const avgWinRate = Math.round(
    sorted.reduce((sum, a) => {
      const som = a.shareOfModel ?? a.citationRate ?? 0;
      const wr = typeof a.winRate === 'number' ? a.winRate : som > 60 ? 45 : 15;
      return sum + wr;
    }, 0) / sorted.length,
  );
  const latestPodium = Math.round(latestAudit.podiumRate ?? latestWinRate);

  const latestTech = Math.round(
    latestAudit.technicalGeoScore ??
      latestAudit.technicalAudit?.overallScore ??
      0,
  );
  const latestSourceRate = Math.round(latestAudit.sourceCitationRate ?? 0);

  const totalObservations = sorted.reduce(
    (sum, a) => sum + (a.observations?.length || 0),
    0,
  );

  // Determine engines actually used in scans
  const activeEngineIds = Array.from(
    new Set(
      sorted.flatMap((a) =>
        (a.enginesUsed && a.enginesUsed.length > 0
          ? a.enginesUsed
          : (a.observations || []).map((o) => o.engine)),
      ),
    ),
  );
  const engineOrder: SupportedEngine[] = ['chatgpt', 'gemini', 'perplexity', 'google_aio', 'google_aimode', 'copilot', 'claude', 'ollama'];
  const orderedEngines = (activeEngineIds.length > 0 ? activeEngineIds : ['chatgpt', 'gemini', 'perplexity', 'copilot'])
    .sort((a, b) => {
      const ia = engineOrder.indexOf(a as SupportedEngine);
      const ib = engineOrder.indexOf(b as SupportedEngine);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    })
    .slice(0, 4);

  const enginePerformance = orderedEngines.map((engId) => {
    let totalObs = 0;
    let recObs = 0;
    let winObs = 0;
    let srcObs = 0;

    for (const a of sorted) {
      const match = (a.observations || []).filter((o) => o.engine === engId);
      totalObs += match.length;
      recObs += match.filter((o) =>
        Boolean(
          o.aiJudgeResult?.isBrandRecommended ||
            o.cited ||
            (typeof o.position === 'number' && o.position <= 3),
        ),
      ).length;
      winObs += match.filter(
        (o) => o.position === 1 || o.aiJudgeResult?.brandPosition === 1,
      ).length;
      srcObs += match.filter((o) =>
        Boolean(o.cited && (o.isSourceCitation || o.aiJudgeResult?.isSourceCitation)),
      ).length;
    }

    return {
      id: engId,
      name: fmtEngine(engId),
      testedQueries: totalObs,
      shareOfModel: totalObs > 0 ? Math.round((recObs / totalObs) * 100) : latestSom,
      winRate: totalObs > 0 ? Math.round((winObs / totalObs) * 100) : latestWinRate,
      sourceRate: totalObs > 0 ? Math.round((srcObs / totalObs) * 100) : latestSourceRate,
    };
  });

  // Sort engines for narrative
  const sortedEngPerf = [...enginePerformance].sort((a, b) => b.shareOfModel - a.shareOfModel);
  const strongestEngine = sortedEngPerf[0];
  const weakestEngine = sortedEngPerf[sortedEngPerf.length - 1];

  // Competitors directly from latest scan + portfolio rank comparison
  const latestCompetitors = (latestAudit.competitorLeaderboard || []).slice(0, 4);
  const competitorComparisonRows = [
    {
      name: brandName,
      shareOfModel: latestSom,
      bestPosition: latestWinRate > 0 ? 1 : latestPodium > 0 ? 2 : null,
      isTarget: true,
    },
    ...latestCompetitors.map((c) => ({
      name: c.name,
      shareOfModel: Math.round(c.shareOfModel || 0),
      bestPosition: c.bestPosition,
      isTarget: false,
    })),
  ].sort((a, b) => b.shareOfModel - a.shareOfModel);

  const topRival = latestCompetitors[0];

  // Categories from latest audit (for deep insight)
  const categoryRows = (latestAudit.categories || []).slice(0, 6);

  // Aggregated Top External Cited Sources
  const sourceMap = new Map<string, number>();
  for (const a of sorted) {
    if (a.topCitedSources) {
      for (const src of a.topCitedSources) {
        if (isExternalWebCitation(src.domain)) {
          sourceMap.set(src.domain, (sourceMap.get(src.domain) || 0) + src.count);
        }
      }
    }
  }
  const topSources = [...sourceMap.entries()]
    .map(([srcDomain, count]) => ({ domain: srcDomain, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);
  const maxSourceCount = Math.max(1, ...topSources.map((s) => s.count));

  // Technical Pillars & Bot Probes from latestAudit
  const techPillars = (latestAudit.technicalAudit?.pillars || []).slice(0, 6);
  const botProbes = (
    latestAudit.technicalAudit?.botProbes?.length
      ? latestAudit.technicalAudit.botProbes
      : latestAudit.crawlResult?.aiBotProbes || []
  ).slice(0, 4);

  // Representative Query Sample (real wins + missed opportunities from latestAudit)
  const latestObs = latestAudit.observations || [];
  const winObsSample = latestObs.filter(
    (o) => Boolean(o.aiJudgeResult?.isBrandRecommended || o.cited),
  );
  const missObsSample = latestObs.filter(
    (o) => !Boolean(o.aiJudgeResult?.isBrandRecommended || o.cited),
  );
  const querySamples = (
    winObsSample.length > 0 && missObsSample.length > 0
      ? [...winObsSample.slice(0, 2), ...missObsSample.slice(0, 2)]
      : latestObs.slice(0, 4)
  ).map((o) => {
    const isWin = Boolean(o.aiJudgeResult?.isBrandRecommended || o.cited);
    const pos = o.position ?? o.aiJudgeResult?.brandPosition ?? null;
    const altComp =
      o.competitorsFound?.[0]?.name ||
      o.aiJudgeResult?.competitors?.[0]?.name ||
      topRival?.name ||
      'ni navedeno';
    return {
      engine: o.engine,
      prompt: o.promptText,
      isWin,
      pos,
      altComp,
    };
  });

  // Concrete Action Plan from latestAudit (fall back only if empty)
  const actionsToShow = (latestAudit.actionPlan || [])
    .slice()
    .sort((a, b) => (b.impactPoints || 0) - (a.impactPoints || 0))
    .slice(0, 4);

  // Humanized Executive Summary text tailored to real numbers
  const auditGrade = latestAudit.grade || gradeFromScore(latestScore);
  const formattedDateRange = `${formatDate(baselineAudit.timestamp)} – ${formatDate(latestAudit.timestamp)}`;
  const displayRows = sorted.length > 6 ? sorted.slice(-6) : sorted;

  const sameDayCount = sorted.filter(
    (a) => formatDate(a.timestamp) === formatDate(latestAudit.timestamp),
  ).length;
  const trendChartData = sorted.map((a) => {
    const d = new Date(a.timestamp);
    const lbl = sameDayCount > 1
      ? d.toLocaleTimeString('sl-SI', { hour: '2-digit', minute: '2-digit' })
      : formatDate(a.timestamp);
    return {
      label: lbl,
      score: Math.round(a.geoScore),
      som: Math.round(a.shareOfModel ?? a.citationRate ?? 0),
    };
  });

  const leadComparisonSentence = topRival
    ? latestSom >= Math.round(topRival.shareOfModel || 0)
      ? `Po pogostosti priporočil (${latestSom}% Share of Model) ${brandName} trenutno vodi pred najbližjim tekmecem (${topRival.name}, ${Math.round(topRival.shareOfModel || 0)}%).`
      : `Vodilni tekmec v AI odgovorih je trenutno ${topRival.name} (${Math.round(topRival.shareOfModel || 0)}% priporočil vs. ${latestSom}% za ${brandName}), kar predstavlja glavno vrzel v zaznavi trga.`
    : `V zadnjem pregledu je ${brandName} dosegel ${latestSom}% delež priporočil v AI iskalnikih.`;

  const diagnosisSentence =
    latestSom >= 45 && latestWinRate < 15
      ? `Ključno opažanje: AI modeli znamko poznajo in jo vključijo na širši seznam (${latestSom}%), vendar jo redko postavijo kot absolutno prvo izbiro (#1 le v ${latestWinRate}% primerov). Poleg tega le ${latestSourceRate}% odgovorov vsebuje neposredno povezavo na ${domain}.`
      : latestTech < 60
      ? `Največja zavora rasti je tehnična pripravljenost domene ${domain} (${latestTech}/100) in neposredno citiranje vira (${latestSourceRate}%), saj jezikovni modeli brez urejenih strukturiranih podatkov težje preverijo uradne storitve in pogoje.`
      : `Kombinacija prisotnosti (${latestSom}% priporočil, ${latestPodium}% v Top-3) in tehnične berljivosti (${latestTech}/100) kaže stabilno izhodišče; poudarek naslednjega koraka naj bo dvig deleža #1 priporočil (trenutno ${latestWinRate}%) in zunanjih citatov (${latestSourceRate}%).`;

  const engineSentence =
    strongestEngine && weakestEngine && strongestEngine.id !== weakestEngine.id
      ? `Najmočnejši kanal je ${strongestEngine.name} (${strongestEngine.shareOfModel}% priporočil), največ neizkoriščenega potenciala pa je na ${weakestEngine.name} (${weakestEngine.shareOfModel}%).`
      : '';

  const handlePrint = () => {
    window.print();
  };

  const handleExportCsv = () => {
    const csv = exportScanHistoryToCsv(sorted, brandName);
    downloadCsvFile(
      `geo-direktorsko-porocilo-${brandName.toLowerCase().replace(/\s+/g, '-')}`,
      csv,
    );
  };

  const content = (
    <div
      id="portfolio-report-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Direktorsko Poročilo • ${brandName}`}
      onClick={onClose}
      className={`fixed top-0 left-0 bottom-0 ${
        isCopilotOpen ? 'right-0 lg:right-[500px]' : 'right-0'
      } z-50 overflow-y-auto overscroll-y-contain bg-zinc-950/75 backdrop-blur-sm flex justify-center items-start p-0 sm:p-6 print:p-0 print:bg-white print:static transition-[right] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]`}
      style={{ WebkitOverflowScrolling: 'touch' }}
    >
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @page {
              size: A4 ${orientation};
              margin: 0;
            }
            @media print {
              html, body {
                background: #ffffff !important;
                color: #09090b !important;
                font-size: 8.5pt !important;
                line-height: 1.38 !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
                margin: 0 !important;
                padding: 0 !important;
              }
              header, footer, main, aside, nav, .print\\:hidden {
                display: none !important;
              }
              #portfolio-report-modal-backdrop {
                position: static !important;
                background: #ffffff !important;
                padding: 0 !important;
                margin: 0 !important;
                overflow: visible !important;
                display: block !important;
                width: 100% !important;
              }
              #portfolio-report-document {
                border: none !important;
                box-shadow: none !important;
                background: #ffffff !important;
                color: #09090b !important;
                max-width: 100% !important;
                width: 100% !important;
                margin: 0 !important;
                padding: 0 !important;
              }
              .dossier-page {
                page-break-before: always !important;
                break-before: page !important;
                page-break-inside: avoid !important;
                break-inside: avoid !important;
                height: ${orientation === 'landscape' ? '209mm' : '296mm'} !important;
                max-height: ${orientation === 'landscape' ? '209mm' : '296mm'} !important;
                display: flex !important;
                flex-direction: column !important;
                justify-content: space-between !important;
                box-sizing: border-box !important;
                overflow: hidden !important;
                margin: 0 !important;
                padding: 11mm 12mm !important;
                border: none !important;
                border-radius: 0 !important;
                box-shadow: none !important;
              }
              .dossier-page:first-of-type {
                page-break-before: avoid !important;
                break-before: avoid !important;
              }
            }
          `,
        }}
      />

      <div
        id="portfolio-report-document"
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full ${
          orientation === 'landscape' ? 'max-w-[1080px]' : 'max-w-[850px]'
        } bg-zinc-100 rounded-none sm:rounded-2xl shadow-2xl border-0 sm:border border-zinc-200 flex flex-col min-h-screen sm:min-h-0 my-0 sm:my-auto print:bg-white print:shadow-none print:border-none print:rounded-none print:max-w-none print:w-full print:m-0 transition-all duration-200`}
      >
        {/* Top Interactive Toolbar (Screen Only) */}
        <div className="sticky top-0 z-20 flex items-center justify-between px-4 sm:px-6 py-3 bg-white/95 backdrop-blur-md text-zinc-900 border-b border-zinc-200 print:hidden sm:rounded-t-2xl gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {renderAgencyMark(20)}
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-semibold tracking-tight text-zinc-950 truncate">
                Direktorsko Poročilo · {brandName}
              </div>
              <div className="text-[11px] font-mono text-zinc-500 truncate tabular-nums">
                {sorted.length} {pluralMeritev(sorted.length)} · {totalObservations} AI odgovorov · {domain}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 ml-auto">
            <div className="hidden sm:flex items-center bg-zinc-100 rounded-lg p-0.5 border border-zinc-200/80 text-xs">
              <button
                type="button"
                onClick={() => setOrientation('portrait')}
                className={`px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer ${
                  orientation === 'portrait' ? 'bg-white text-zinc-950 shadow-2xs' : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                Pokončno
              </button>
              <button
                type="button"
                onClick={() => setOrientation('landscape')}
                className={`px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer ${
                  orientation === 'landscape' ? 'bg-white text-zinc-950 shadow-2xs' : 'text-zinc-500 hover:text-zinc-800'
                }`}
              >
                Ležeče
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-zinc-50 text-zinc-800 rounded-lg text-xs font-medium border border-zinc-200 transition-colors cursor-pointer"
              title="Izvozi podatke v CSV"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-zinc-500" />
              <span className="hidden sm:inline">Izvozi CSV</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-zinc-950 hover:bg-zinc-800 text-white rounded-lg text-xs font-medium transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Natisni / Shrani PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-zinc-400 hover:text-zinc-800 rounded-lg hover:bg-zinc-100 transition-colors cursor-pointer"
              aria-label="Zapri"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Document Pages */}
        <div className="p-3 sm:p-6 space-y-4 print:p-0 print:space-y-0">
          {/* ════════════════════ STRAN 1: IZVRŠNI PREGLED, TREND & KRONOLOGIJA ════════════════════ */}
          <div className="dossier-page border border-zinc-200 rounded-xl p-5 sm:p-8 bg-white flex flex-col justify-between sm:min-h-[268mm]">
            <div className="space-y-4">
              {/* Topbar */}
              <div className="flex items-center justify-between border-b border-zinc-200 pb-2.5">
                <div className="flex items-center gap-2 text-[11px] font-medium text-zinc-600">
                  {renderAgencyMark(16)}
                  <span className="font-semibold text-zinc-900">{agencyTitle}</span>
                  <span className="text-zinc-300">·</span>
                  <span>Izvršni GEO Dosje za vodstvo</span>
                </div>
                <div className="font-mono text-[10px] text-zinc-500 tracking-wider uppercase tabular-nums">
                  01 / 03 · {formatDate(latestAudit.timestamp)}
                </div>
              </div>

              {/* Hero Lockup + Score Ring */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    {!faviconFailed && domain ? (
                      <img
                        src={`/api/favicon?domain=${encodeURIComponent(domain)}`}
                        alt={brandName}
                        onError={() => setFaviconFailed(true)}
                        className="w-5 h-5 rounded border border-zinc-200 bg-white p-0.5 object-contain shrink-0"
                      />
                    ) : (
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-zinc-950 text-white text-[9px] font-bold shrink-0">
                        {initials}
                      </span>
                    )}
                    <span className="text-xs font-semibold text-zinc-950">{brandName}</span>
                    <span className="text-zinc-300">·</span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-500">
                      <Globe className="w-3 h-3" />
                      {domain}
                    </span>
                    <span className="text-zinc-300">·</span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500 tabular-nums">
                      <Calendar className="w-3 h-3" />
                      {formattedDateRange}
                    </span>
                  </div>
                  <h1 className="clay-title text-lg sm:text-[21px] font-bold text-zinc-950 tracking-tight leading-snug">
                    Analiza AI vidnosti, tržnega deleža in tehnične pripravljenosti
                  </h1>
                  <p className="text-[11px] text-zinc-500 mt-1 tabular-nums">
                    Vzorec: <strong>{sorted.length}</strong> {pluralMeritev(sorted.length)} ·{' '}
                    <strong>{totalObservations}</strong> neposrednih povpraševanj v {orderedEngines.length} AI sisteme
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0 border border-zinc-200 rounded-lg px-3.5 py-2.5 bg-zinc-50/60">
                  <CircularScoreRing score={latestScore} />
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                      Zadnja GEO ocena
                    </div>
                    <div className="text-xs font-bold text-zinc-950 mt-0.5">
                      Razred {auditGrade}
                    </div>
                    <div
                      className={`text-[11px] font-mono font-semibold mt-0.5 tabular-nums ${
                        scoreDelta > 0
                          ? 'text-emerald-700'
                          : scoreDelta < 0
                          ? 'text-rose-700'
                          : 'text-zinc-500'
                      }`}
                    >
                      {scoreDelta > 0 ? `+${scoreDelta}` : scoreDelta} {pluralTocka(scoreDelta)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Unified 4-Column Hairline Scorecard Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 border border-zinc-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 bg-white">
                <div className="p-3">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                    Delež priporočil (SoM)
                  </div>
                  <div className="text-xl font-bold font-mono text-zinc-950 mt-1 tabular-nums">
                    {latestSom}%
                  </div>
                  <div className="text-[10px] text-zinc-500 mt-0.5 tabular-nums">
                    Povprečje obdobja: {avgSom}%
                  </div>
                </div>

                <div className="p-3">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                    #1 Prva izbira &amp; Top-3
                  </div>
                  <div className="text-xl font-bold font-mono text-zinc-950 mt-1 tabular-nums">
                    {latestWinRate}%{' '}
                    <span className="text-xs font-normal text-zinc-400">/ {latestPodium}%</span>
                  </div>
                  <div className="text-[10px] text-zinc-500 mt-0.5">
                    Absolutno #1 vs. med top 3
                  </div>
                </div>

                <div className="p-3">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                    Neposredni citati vira
                  </div>
                  <div className="text-xl font-bold font-mono text-zinc-950 mt-1 tabular-nums">
                    {latestSourceRate}%
                  </div>
                  <div className="text-[10px] text-zinc-500 mt-0.5">
                    Odgovorov s povezavo na {domain}
                  </div>
                </div>

                <div className="p-3">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                    Tehnična pripravljenost
                  </div>
                  <div className="text-xl font-bold font-mono text-zinc-950 mt-1 tabular-nums">
                    {latestTech}%
                  </div>
                  <div className="text-[10px] text-zinc-500 mt-0.5 tabular-nums">
                    Premik ocene: {baselineScore} → {latestScore}
                  </div>
                </div>
              </div>

              {/* Humanized Strategic Commentary */}
              <div className="border-l-2 border-zinc-950 bg-zinc-50/80 pl-3.5 pr-4 py-3 rounded-r-lg space-y-1.5">
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-500">
                  Ključne ugotovitve in strateška interpretacija
                </div>
                <p className="text-[11.5px] text-zinc-800 leading-relaxed">
                  {leadComparisonSentence} {diagnosisSentence}
                </p>
                {engineSentence && (
                  <p className="text-[11px] text-zinc-600 leading-relaxed">
                    {engineSentence}
                  </p>
                )}
              </div>

              {/* Visual Trend Chart (SVG) */}
              <PortfolioTrendChart audits={trendChartData} />

              {/* Chronology Matrix with Real SVG Logos */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <h2 className="text-[11px] font-mono font-bold uppercase tracking-wider text-zinc-700">
                    1. Kronologija meritev ({sorted.length} {pluralMeritev(sorted.length)})
                  </h2>
                  {sorted.length > displayRows.length && (
                    <span className="text-[10px] font-mono text-zinc-400">
                      Zadnjih {displayRows.length} od {sorted.length}
                    </span>
                  )}
                </div>

                <div className="border border-zinc-200 rounded-lg overflow-hidden bg-white">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-zinc-50/80 text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                        <th className="py-1.5 px-3 font-semibold">Datum &amp; čas</th>
                        <th className="py-1.5 px-2 font-semibold text-center">GEO</th>
                        <th className="py-1.5 px-2 font-semibold text-center">Razred</th>
                        <th className="py-1.5 px-2 font-semibold text-center">SoM</th>
                        <th className="py-1.5 px-2 font-semibold text-center">#1</th>
                        <th className="py-1.5 px-2 font-semibold text-center">Citati</th>
                        <th className="py-1.5 px-2 font-semibold text-center">Tehnika</th>
                        <th className="py-1.5 px-3 font-semibold text-right">AI modeli</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 tabular-nums">
                      {displayRows.map((audit) => {
                        const sc = Math.round(audit.geoScore);
                        const som = Math.round(audit.shareOfModel ?? audit.citationRate ?? 0);
                        const wr =
                          typeof audit.winRate === 'number'
                            ? Math.round(audit.winRate)
                            : som > 60
                            ? 45
                            : 15;
                        const srcRate = Math.round(audit.sourceCitationRate ?? 0);
                        const tech = Math.round(
                          audit.technicalGeoScore ??
                            audit.technicalAudit?.overallScore ??
                            latestTech,
                        );
                        const grade = audit.grade || gradeFromScore(sc);
                        const engs = (audit.enginesUsed && audit.enginesUsed.length > 0
                          ? audit.enginesUsed
                          : ['chatgpt', 'gemini', 'perplexity', 'copilot']
                        ).slice(0, 5);

                        return (
                          <tr key={audit.id}>
                            <td className="py-1.5 px-3 font-mono text-[11px] text-zinc-700 whitespace-nowrap">
                              {formatDateTime(audit.timestamp)}
                            </td>
                            <td className="py-1.5 px-2 text-center font-mono font-bold text-zinc-950">
                              {sc}/100
                            </td>
                            <td className="py-1.5 px-2 text-center">
                              <span
                                className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                                  sc >= 70
                                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                    : sc >= 50
                                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                                }`}
                              >
                                {grade}
                              </span>
                            </td>
                            <td className="py-1.5 px-2 text-center font-mono font-semibold text-zinc-900">
                              {som}%
                            </td>
                            <td className="py-1.5 px-2 text-center font-mono text-zinc-900">
                              {wr}%
                            </td>
                            <td className="py-1.5 px-2 text-center font-mono text-zinc-600">
                              {srcRate}%
                            </td>
                            <td className="py-1.5 px-2 text-center font-mono text-zinc-600">
                              {tech}%
                            </td>
                            <td className="py-1.5 px-3">
                              <div className="flex items-center justify-end gap-2">
                                {engs.map((e) => (
                                  <span
                                    key={e}
                                    title={fmtEngine(e)}
                                    className="inline-flex items-center justify-center"
                                  >
                                    <EngineMark engine={e} sizeClass="w-3.5 h-3.5" />
                                  </span>
                                ))}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] text-zinc-400 font-mono border-t border-zinc-200 pt-2.5 mt-3">
              <span>{brandName} · Direktorski GEO Dosje</span>
              <span>Stran 1 od 3</span>
            </div>
          </div>

          {/* ════════════════════ STRAN 2: MODELI, KONKURENCA, KATEGORIJE & VIRI ════════════════════ */}
          <div className="dossier-page border border-zinc-200 rounded-xl p-5 sm:p-8 bg-white flex flex-col justify-between sm:min-h-[268mm]">
            <div className="space-y-4">
              {/* Topbar */}
              <div className="flex items-center justify-between border-b border-zinc-200 pb-2.5">
                <div className="flex items-center gap-2 text-[11px] font-medium text-zinc-600">
                  {renderAgencyMark(16)}
                  <span className="font-semibold text-zinc-900">{brandName}</span>
                  <span className="text-zinc-300">·</span>
                  <span>AI Modeli, Konkurenca &amp; Nakupni Nameni</span>
                </div>
                <div className="font-mono text-[10px] text-zinc-500 tracking-wider uppercase tabular-nums">
                  02 / 03 · {formattedDateRange}
                </div>
              </div>

              {/* 2. AI Model Matrix with Official Logos */}
              <div>
                <h2 className="text-[11px] font-mono font-bold uppercase tracking-wider text-zinc-700 mb-2">
                  2. Primerjalna uspešnost po AI iskalnih sistemih
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 border border-zinc-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 bg-white">
                  {enginePerformance.map((eng) => (
                    <div key={eng.id} className="p-3.5 flex flex-col justify-between">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <EngineMark engine={eng.id} sizeClass="w-4 h-4" />
                          <span className="text-xs font-semibold text-zinc-950 truncate">{eng.name}</span>
                        </div>
                      </div>
                      <div className="flex items-baseline justify-between mb-1">
                        <span className="text-xl font-bold font-mono text-zinc-950 tabular-nums">
                          {eng.shareOfModel}%
                        </span>
                        <span className="text-[10px] font-mono text-zinc-400">SoM</span>
                      </div>
                      <div className="w-full bg-zinc-100 h-1 rounded-full overflow-hidden mb-2.5">
                        <div
                          className="h-full bg-zinc-950 rounded-full"
                          style={{ width: `${Math.min(100, eng.shareOfModel)}%` }}
                        />
                      </div>
                      <div className="space-y-1 text-[10px] font-mono text-zinc-500 pt-2 border-t border-zinc-100 tabular-nums">
                        <div className="flex items-center justify-between">
                          <span>#1 Zmaga</span>
                          <strong className="text-zinc-900">{eng.winRate}%</strong>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Citati vira</span>
                          <strong className="text-zinc-900">{eng.sourceRate}%</strong>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Testiranih poizvedb</span>
                          <span className="text-zinc-700">{eng.testedQueries}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 3. Competitor Benchmark (Brand vs Rivals) + Categories */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="border border-zinc-200 rounded-lg p-3.5 bg-white">
                  <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-zinc-100">
                    <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-zinc-800">
                      3A. Konkurenčna primerjava (zadnja meritev)
                    </h3>
                    <span className="text-[10px] font-mono text-zinc-400">Share of Model</span>
                  </div>
                  <div className="space-y-2.5">
                    {competitorComparisonRows.map((row, idx) => (
                      <div key={row.name}>
                        <div className="flex items-center justify-between text-xs mb-1 gap-2">
                          <span className="flex items-center gap-1.5 min-w-0 truncate">
                            <span className="font-mono text-[10px] text-zinc-400 w-4 shrink-0">
                              #{idx + 1}
                            </span>
                            <span className={`truncate ${row.isTarget ? 'font-bold text-zinc-950' : 'font-medium text-zinc-700'}`}>
                              {row.name}
                            </span>
                            {row.isTarget && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-mono uppercase bg-zinc-950 text-white shrink-0">
                                Vi
                              </span>
                            )}
                          </span>
                          <span className="font-mono font-semibold text-zinc-900 shrink-0 tabular-nums">
                            {row.shareOfModel}%
                          </span>
                        </div>
                        <div className="w-full bg-zinc-100 h-1.5 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${row.isTarget ? 'bg-zinc-950' : 'bg-zinc-400'}`}
                            style={{ width: `${Math.min(100, row.shareOfModel)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Categories / Intent Benchmarks */}
                <div className="border border-zinc-200 rounded-lg p-3.5 bg-white">
                  <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-zinc-100">
                    <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-zinc-800">
                      3B. Dimenzije GEO kakovosti (vs. cilj)
                    </h3>
                    <span className="text-[10px] font-mono text-zinc-400">Ocena / Cilj</span>
                  </div>
                  {categoryRows.length > 0 ? (
                    <div className="space-y-2.5">
                      {categoryRows.map((cat) => (
                        <div key={cat.key}>
                          <div className="flex items-center justify-between text-xs mb-1 gap-2">
                            <span className="font-medium text-zinc-800 truncate">{cat.label}</span>
                            <span className="font-mono text-[11px] shrink-0 tabular-nums">
                              <strong className="text-zinc-950">{Math.round(cat.score)}%</strong>
                              <span className="text-zinc-400"> / {Math.round(cat.benchmark)}%</span>
                            </span>
                          </div>
                          <div className="relative w-full bg-zinc-100 h-1.5 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-zinc-900 rounded-full"
                              style={{ width: `${Math.min(100, cat.score)}%` }}
                            />
                            <div
                              className="absolute top-0 bottom-0 w-0.5 bg-zinc-950/60"
                              style={{ left: `${Math.min(100, cat.benchmark)}%` }}
                              title={`Cilj: ${cat.benchmark}%`}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500 py-3">Podrobne kategorije za to meritev niso na voljo.</p>
                  )}
                </div>
              </div>

              {/* 4. Top Cited External Domains */}
              <div className="border border-zinc-200 rounded-lg p-3.5 bg-white">
                <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-zinc-100">
                  <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-zinc-800">
                    4. Zunanje spletne domene, na katere se AI modeli najpogosteje sklicujejo
                  </h3>
                  <span className="text-[10px] font-mono text-zinc-400">Skupno citatov</span>
                </div>
                {topSources.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                    {topSources.map((s, i) => (
                      <div key={s.domain} className="flex items-center justify-between gap-3 py-1 border-b border-zinc-100 last:border-b-0 text-xs">
                        <span className="truncate font-medium text-zinc-900">
                          <span className="font-mono text-zinc-400 mr-1.5">{i + 1}.</span>
                          {s.domain}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="w-16 h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-zinc-900 rounded-full"
                              style={{ width: `${Math.round((s.count / maxSourceCount) * 100)}%` }}
                            />
                          </div>
                          <span className="font-mono font-semibold text-zinc-950 w-7 text-right tabular-nums">
                            {s.count}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500 py-2">
                    V zabeleženih poizvedbah modeli niso eksplicitno navedli zunanjih spletnih virov.
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] text-zinc-400 font-mono border-t border-zinc-200 pt-2.5 mt-3">
              <span>{brandName} · Direktorski GEO Dosje</span>
              <span>Stran 2 od 3</span>
            </div>
          </div>

          {/* ════════════════════ STRAN 3: TEHNIČNA DIAGNOSTIKA, PRIMERI ODGOVOROV & AKCIJSKI NAČRT ════════════════════ */}
          <div className="dossier-page border border-zinc-200 rounded-xl p-5 sm:p-8 bg-white flex flex-col justify-between sm:min-h-[268mm]">
            <div className="space-y-4">
              {/* Topbar */}
              <div className="flex items-center justify-between border-b border-zinc-200 pb-2.5">
                <div className="flex items-center gap-2 text-[11px] font-medium text-zinc-600">
                  {renderAgencyMark(16)}
                  <span className="font-semibold text-zinc-900">{brandName}</span>
                  <span className="text-zinc-300">·</span>
                  <span>Tehnična diagnostika &amp; Akcijski načrt</span>
                </div>
                <div className="font-mono text-[10px] text-zinc-500 tracking-wider uppercase tabular-nums">
                  03 / 03 · {domain}
                </div>
              </div>

              {/* 5. Technical Audit Pillars & AI Bot Probes */}
              <div>
                <h2 className="text-[11px] font-mono font-bold uppercase tracking-wider text-zinc-700 mb-2">
                  5. Tehnična pripravljenost domene {domain} ({latestTech}/100)
                </h2>
                {techPillars.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-2.5">
                    {techPillars.map((pil) => (
                      <div key={pil.id} className="border border-zinc-200 rounded-lg p-2.5 bg-white">
                        <div className="flex items-center justify-between gap-1.5 mb-1">
                          <span className="text-[11px] font-semibold text-zinc-900 truncate">{pil.title}</span>
                          {pil.status === 'pass' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          ) : pil.status === 'warn' ? (
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                          )}
                        </div>
                        <div className="flex items-baseline justify-between text-[11px] font-mono tabular-nums">
                          <span className="font-bold text-zinc-950">{Math.round(pil.score)}/100</span>
                          <span className="text-[10px] text-zinc-400">utež {pil.weight}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {botProbes.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 border border-zinc-200 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 bg-zinc-50/50">
                    {botProbes.map((b) => (
                      <div key={b.botName} className="px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono font-medium text-zinc-800 truncate">{b.botName}</span>
                        <span
                          className={`font-mono text-[10px] font-semibold shrink-0 tabular-nums ${
                            b.isAccessible ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {b.isAccessible ? `HTTP ${b.httpStatus || 200}` : 'Blokiran'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 6. Real Sample Queries from Latest Audit */}
              {querySamples.length > 0 && (
                <div>
                  <h2 className="text-[11px] font-mono font-bold uppercase tracking-wider text-zinc-700 mb-2">
                    6. Vzorčna vprašanja kupcev v žive AI sisteme
                  </h2>
                  <div className="border border-zinc-200 rounded-lg divide-y divide-zinc-100 bg-white">
                    {querySamples.map((q, idx) => (
                      <div key={idx} className="px-3 py-2 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <EngineMark engine={q.engine} sizeClass="w-3.5 h-3.5" />
                          <span className="text-zinc-800 truncate">&ldquo;{q.prompt}&rdquo;</span>
                        </div>
                        <span
                          className={`font-mono text-[10px] font-semibold shrink-0 px-2 py-0.5 rounded border whitespace-nowrap ${
                            q.isWin
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-zinc-50 text-zinc-700 border-zinc-200'
                          }`}
                        >
                          {q.isWin
                            ? q.pos
                              ? `Priporočen (#${q.pos})`
                              : 'Priporočen'
                            : `Brez omembe · #1 ${q.altComp}`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 7. Concrete Audit Action Plan */}
              <div>
                <h2 className="text-[11px] font-mono font-bold uppercase tracking-wider text-zinc-700 mb-2">
                  7. Prioritetni 30-dnevni akcijski načrt
                </h2>
                <div className="border border-zinc-200 rounded-lg overflow-hidden bg-white">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 bg-zinc-50/80 text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                        <th className="py-1.5 px-3 font-semibold">#</th>
                        <th className="py-1.5 px-3 font-semibold">Konkreten ukrep za {domain}</th>
                        <th className="py-1.5 px-3 font-semibold">Napor</th>
                        <th className="py-1.5 px-3 font-semibold text-right">Učinek</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {actionsToShow.length > 0 ? (
                        actionsToShow.map((act, idx) => (
                          <tr key={idx}>
                            <td className="py-2 px-3 font-mono font-bold text-zinc-500 align-top">
                              P{idx + 1}
                            </td>
                            <td className="py-2 px-3 text-zinc-700">
                              <strong className="text-zinc-950 block">{act.title}</strong>
                              <span className="text-[11px] text-zinc-600">{act.action}</span>
                            </td>
                            <td className="py-2 px-3 font-mono text-[10px] text-zinc-500 whitespace-nowrap align-top uppercase">
                              {act.effort === 'low' ? 'Nizek' : act.effort === 'medium' ? 'Srednji' : 'Višji'}
                            </td>
                            <td className="py-2 px-3 font-mono text-[11px] font-bold text-emerald-700 text-right whitespace-nowrap align-top tabular-nums">
                              +{act.impactPoints} {pluralTocka(act.impactPoints)}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td className="py-2 px-3 font-mono font-bold text-zinc-500">P1</td>
                          <td className="py-2 px-3 text-zinc-700">
                            <strong className="text-zinc-950 block">Uredite strukturirane podatke (Schema.org) in /llms.txt</strong>
                            <span className="text-[11px] text-zinc-600">
                              Zagotovite jasno faktografijo in primerljive podatke o storitvah neposredno v glavi strani {domain}.
                            </span>
                          </td>
                          <td className="py-2 px-3 font-mono text-[10px] text-zinc-500">Nizek</td>
                          <td className="py-2 px-3 font-mono text-[11px] font-bold text-emerald-700 text-right">+12 točk</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Methodology Note */}
              <div className="border border-zinc-200 rounded-lg bg-zinc-50/70 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[10.5px] text-zinc-600">
                <div>
                  <span className="font-mono font-bold uppercase text-zinc-500 tracking-wider mr-2">
                    Metodologija:
                  </span>
                  Podatki temeljijo na neposrednih povpraševanjih kupcev v žive AI sisteme po okviru{' '}
                  <em>Aggarwal et al. (ACM KDD 2024: GEO)</em>.
                </div>
                <div className="font-mono text-[10px] text-zinc-500 shrink-0 tabular-nums">
                  {new Date().toISOString().slice(0, 10)}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between text-[10px] text-zinc-400 font-mono border-t border-zinc-200 pt-2.5 mt-3">
              <span>{brandName} · Pripravil: {agencyTitle}{agencyContactLine ? ` · ${agencyContactLine}` : ''}</span>
              <span>Stran 3 od 3</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
