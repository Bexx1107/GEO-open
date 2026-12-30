'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { CitationObservation, SupportedEngine, GEOScoreResult } from '@/lib/types';
import { isExternalWebCitation, cleanCitationDomain } from '@/lib/analytics/aggregate';
import { engineLabel } from '@/lib/analytics/categories';
import {
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  XCircle,
  Sparkles,
  Brain,
  Loader2,
  ExternalLink,
  ShieldCheck,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

interface AIJudgeResult {
  isBrandMentioned: boolean;
  isBrandRecommended: boolean;
  brandPosition: number | null;
  sentiment: 'positive' | 'neutral' | 'negative';
  isSourceCitation: boolean;
  citationType: 'absorbed' | 'mentioned' | null;
  confidence: number;
  detectionReason: string;
  competitors: { name: string; position: number; domain?: string }[];
  citedSources: string[];
  keyHighlights: string[];
  evaluationSummary: string;
  judgeModelUsed: string;
}

interface ResponseInspectorProps {
  observations: CitationObservation[];
  brandName: string;
  auditId?: string;
  targetUrl?: string;
  onAuditUpdated?: (updatedAudit: GEOScoreResult) => void;
  targetEngine?: SupportedEngine;
  locale?: string;
}

function findBrandAliasesInText(
  text: string,
  brandName: string,
  targetUrl?: string,
  ...extraTexts: (string | undefined | null)[]
): string[] {
  const aliases = new Set<string>();
  const trimmedBrand = (brandName || '').trim();
  if (trimmedBrand) {
    aliases.add(trimmedBrand);
  }

  if (targetUrl) {
    try {
      const clean = targetUrl.replace(/^https?:\/\//i, '').replace(/^www\./i, '').split('/')[0];
      if (clean) aliases.add(clean);
      const base = clean.split('.')[0];
      if (base && base.length >= 3) aliases.add(base);
    } catch {}
  }

  // CamelCase split (e.g. RedEyeMonkey -> "Red Eye Monkey")
  if (trimmedBrand) {
    const camelSplit = trimmedBrand.replace(/([a-z])([A-Z])/g, '$1 $2').trim();
    if (camelSplit !== trimmedBrand && camelSplit.length > 2) {
      aliases.add(camelSplit);
    }
  }

  // Normalized alphanumeric brand string (e.g. "redeyemonkey")
  const normBrand = trimmedBrand.toLowerCase().replace(/[^a-z0-9čšžćđ]/gi, '');
  if (!normBrand || normBrand.length < 3) {
    return Array.from(aliases);
  }

  // Search across main text + any extra texts (e.g. judge summaries) for sequences of words that concatenate to normBrand
  const allTexts = [text, ...extraTexts.filter(Boolean)].join('\n');
  const wordRegex = /[A-Za-z0-9čšžćđČŠŽĆĐ]+/g;
  const words: { word: string; start: number; end: number }[] = [];
  let m: RegExpExecArray | null;

  while ((m = wordRegex.exec(allTexts)) !== null) {
    words.push({ word: m[0], start: m.index, end: m.index + m[0].length });
  }

  for (let i = 0; i < words.length; i++) {
    let accum = '';
    for (let j = i; j < Math.min(words.length, i + 6); j++) {
      accum += words[j].word.toLowerCase().replace(/[^a-z0-9čšžćđ]/gi, '');
      if (accum === normBrand) {
        const matchSpan = allTexts.substring(words[i].start, words[j].end);
        if (matchSpan && matchSpan.trim()) {
          aliases.add(matchSpan.trim());
        }
        break;
      }
      if (accum.length > normBrand.length) {
        break;
      }
    }
  }

  return Array.from(aliases);
}

export function ResponseInspector({
  observations,
  brandName,
  auditId,
  targetUrl,
  onAuditUpdated,
  targetEngine,
  locale,
}: ResponseInspectorProps) {
  const isEn = locale === 'en';
  const availableEngines = Array.from(new Set(observations.map((o) => o.engine)));
  const [selectedEngine, setSelectedEngine] = useState<SupportedEngine>(
    targetEngine && availableEngines.includes(targetEngine) ? targetEngine : availableEngines[0] || 'chatgpt'
  );

  const engineObservations = observations.filter((o) => o.engine === selectedEngine);
  const [selectedQueryIdx, setSelectedQueryIdx] = useState(0);

  useEffect(() => {
    if (targetEngine && availableEngines.includes(targetEngine)) {
      setSelectedEngine(targetEngine);
      setSelectedQueryIdx(0);
    }
  }, [targetEngine, observations]);

  const hasBrandScopedHedge = (obs: CitationObservation | undefined): boolean => {
    if (!obs?.hedgePhraseFound || !obs.text) return false;
    const textLow = obs.text.toLowerCase();
    const hedgeLow = obs.hedgePhraseFound.toLowerCase();
    const hIdx = textLow.indexOf(hedgeLow);
    if (hIdx === -1) return false;
    const aliases = findBrandAliasesInText(obs.text, brandName, targetUrl);
    if (aliases.length === 0) return false;
    const hEnd = hIdx + hedgeLow.length;
    return aliases.some((alias) => {
      const aLow = alias.toLowerCase();
      let from = 0;
      while (from < textLow.length) {
        const aIdx = textLow.indexOf(aLow, from);
        if (aIdx === -1) break;
        const aEnd = aIdx + aLow.length;
        if (hEnd >= aIdx - 200 && hIdx <= aEnd + 200) return true;
        from = aIdx + 1;
      }
      return false;
    });
  };

  const currentObservation =
    engineObservations[selectedQueryIdx] || engineObservations[0] || observations[0];

  // AI Judge State
  const [aiJudgeResults, setAiJudgeResults] = useState<Record<string, AIJudgeResult>>({});
  const [isJudging, setIsJudging] = useState(false);
  const [judgeError, setJudgeError] = useState<string | null>(null);

  // Single Query Redo State
  const [isRetrying, setIsRetrying] = useState(false);
  const [retryFeedback, setRetryFeedback] = useState<string | null>(null);

  const currentJudgeKey = `${selectedEngine}-${selectedQueryIdx}`;
  const activeJudgeResult = aiJudgeResults[currentJudgeKey] || currentObservation?.aiJudgeResult || null;

  const currentBrandAliases = useMemo(() => {
    return findBrandAliasesInText(
      currentObservation?.text || '',
      brandName,
      targetUrl,
      activeJudgeResult?.detectionReason,
      activeJudgeResult?.evaluationSummary
    );
  }, [
    currentObservation?.text,
    brandName,
    targetUrl,
    activeJudgeResult?.detectionReason,
    activeJudgeResult?.evaluationSummary,
  ]);

  const handleRunAIJudge = async () => {
    if (!currentObservation) return;
    setIsJudging(true);
    setJudgeError(null);
    try {
      const res = await fetch('/api/audit/judge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: currentObservation.promptText,
          text: currentObservation.text,
          brandName,
          targetUrl: targetUrl || '',
          engine: currentObservation.engine,
          intent: currentObservation.intent,
        }),
      });
      const data = await res.json();
      if (data.evaluation) {
        setAiJudgeResults((prev) => ({
          ...prev,
          [currentJudgeKey]: data.evaluation,
        }));
      } else if (data.error) {
        setJudgeError(data.error);
      }
    } catch {
      setJudgeError('AI analiza trenutno ni uspela.');
    } finally {
      setIsJudging(false);
    }
  };

  const handleRetryQuery = async () => {
    if (!currentObservation || isRetrying) return;
    setIsRetrying(true);
    setRetryFeedback(null);
    setJudgeError(null);
    try {
      const res = await fetch('/api/audit/retry-query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auditId,
          engine: currentObservation.engine,
          promptText: currentObservation.promptText,
          intent: currentObservation.intent || 'commercial',
          targetUrl: targetUrl || '',
          brandName,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Ponovni klic modela ni uspel.');
      }

      if (data.updatedObservation?.aiJudgeResult) {
        setAiJudgeResults((prev) => ({
          ...prev,
          [currentJudgeKey]: data.updatedObservation.aiJudgeResult,
        }));
      }

      if (data.updatedAudit && onAuditUpdated) {
        onAuditUpdated(data.updatedAudit);
      }
      setRetryFeedback(
        data.isFreeRetry
          ? (isEn
              ? 'Prompt retried for free (0 credits used) and GEO score updated!'
              : 'Poizvedba je bila ponovno izvedena brezplačno (0 porabljenih kreditov) in ocena posodobljena!')
          : (isEn
              ? 'Prompt retried and GEO score updated!'
              : 'Poizvedba je bila ponovno izvedena, AI sodnik zagnan in celoten GEO rezultat posodobljen!')
      );
      setTimeout(() => setRetryFeedback(null), 5000);
    } catch (err: any) {
      setRetryFeedback(err.message || 'Napaka pri ponovnem klicu.');
    } finally {
      setIsRetrying(false);
    }
  };

  const getEngineColor = (eng: string) => {
    switch (eng) {
      case 'chatgpt':
        return { border: 'border-emerald-500 text-emerald-700 ', dot: 'bg-emerald-500' };
      case 'perplexity':
        return { border: 'border-teal-500 text-teal-700 ', dot: 'bg-teal-500' };
      case 'gemini':
        return { border: 'border-blue-500 text-blue-700 ', dot: 'bg-blue-500' };
      case 'claude':
        return { border: 'border-amber-500 text-amber-700 ', dot: 'bg-amber-500' };
      case 'ollama':
        return { border: 'border-purple-500 text-purple-700 ', dot: 'bg-purple-500' };
      default:
        return { border: 'border-indigo-500 text-indigo-700 ', dot: 'bg-indigo-500' };
    }
  };

  // Safe markdown and inline highlighter that NEVER breaks URLs or splits inside links
  const renderFormattedMarkdown = (text: string, currentObs?: CitationObservation) => {
    if (!text) {
      const isTechnicalOnly =
        currentObs?.detectionReason?.includes('brezplačni $0') ||
        currentObs?.detectionReason?.includes('tehnična GEO analiza') ||
        currentObs?.detectionReason?.includes('tehnični GEO pregled');

      if (isTechnicalOnly) {
        return (
          <div className="p-4 rounded-xl border border-blue-200  bg-blue-50/60  space-y-2.5 text-xs text-blue-900 ">
            <div className="flex items-center space-x-2 font-bold text-blue-800 ">
              <ShieldCheck className="w-4 h-4 text-blue-600  flex-shrink-0" />
              <span>Izveden je bil tehnični pregled (Vključeno v paket)</span>
            </div>
            <p className="leading-relaxed text-slate-600 ">
              Ta poizvedba ni bila poslana v AI iskalnik, saj ste izbrali takojšnji tehnični pregled strani. Celotno oceno pripravljenosti si lahko ogledate v zavihku »Tehnična analiza«.
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={handleRetryQuery}
                disabled={isRetrying}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-all cursor-pointer shadow-xs"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isRetrying ? 'animate-spin' : ''}`} />
                <span>
                  {isEn
                    ? `Run this query with ${engineLabel(currentObs?.engine || '')}`
                    : `Zaženi to poizvedbo z ${engineLabel(currentObs?.engine || '')}`}
                </span>
              </button>
            </div>
          </div>
        );
      }

      const isApiError = currentObs?.status === 'api_error';
      const isMissingKey = currentObs?.status === 'missing_key';
      const isOllama = currentObs?.engine === 'ollama';

      return (
        <div className="p-4 rounded-xl border border-amber-200  bg-amber-50/60  space-y-2.5 text-xs text-amber-900 ">
          <div className="flex items-center space-x-2 font-bold text-amber-800 ">
            <AlertTriangle className="w-4 h-4 text-amber-600  flex-shrink-0" />
            <span>Za to poizvedbo model ni vrnil besedila</span>
          </div>

          <p className="leading-relaxed text-slate-600 ">
            {isOllama
              ? 'Model Ollama se ni pravočasno odzval ali pa je oblačni proxy potekel (timeout). Če uporabljate oblačne modele, preverite povezavo, ali pa izberite nameščeni lokalni model (npr. ornith-1.5:9b).'
              : isApiError
              ? `Ponudnik API je vrnil napako (${currentObs?.detectionReason || 'Omejitev števila zahtevkov ali 429 Rate Limit'}). Sistem je samodejno zabeležil izpad.`
              : isMissingKey
              ? 'API ključ ali storitev za ta model ni nastavljena v nastavitvah ali v okoljski spremenljivki .env.'
              : 'Model je vrnil prazen odgovor ali pa je bila poizvedba prekinjena pred zaključkom generiranja.'}
          </p>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-amber-200/60">
            <div className="text-[11px] font-mono text-slate-500">
              {isEn ? 'Call status:' : 'Status klica:'} <span className="font-bold">{currentObs?.status || 'empty'}</span> • {isEn ? 'Engine:' : 'Iskalnik:'} <span className="font-bold">{engineLabel(currentObs?.engine || '')}</span>
            </div>
            <button
              type="button"
              onClick={handleRetryQuery}
              disabled={isRetrying}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-all cursor-pointer shadow-xs active:scale-[0.98] disabled:opacity-50"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isRetrying ? 'animate-spin' : ''}`} />
              <span>
                {isRetrying
                  ? (isEn ? 'Refreshing...' : 'Osvežujem...')
                  : (isEn ? 'Retry prompt (Free)' : 'Ponovi vprašanje (Brezplačno)')}
              </span>
            </button>
          </div>
        </div>
      );
    }

    const isOrganicFallback = Boolean(
      currentObs?.isOrganicFallback ||
      currentObs?.model?.includes('organic_fallback') ||
      currentObs?.model?.includes('organic-fallback')
    );

    if (isOrganicFallback) {
      const orgLines = text.split('\n').map((l) => l.trim()).filter(Boolean);
      return (
        <div className="space-y-3 text-xs sm:text-sm leading-relaxed text-slate-700">
          <div className="p-3.5 rounded-xl border border-sky-200 bg-sky-50/70 space-y-1.5 text-xs text-sky-950">
            <div className="font-bold text-sky-900">
              {isEn
                ? 'Google did not display an AI Overview for this query'
                : 'Google za to poizvedbo ni prikazal AI Overview odgovora'}
            </div>
            <p className="text-sky-900/85 leading-relaxed">
              {isEn
                ? 'Google Search skips AI Overviews on some longer queries. Shown below for reference only are the top 3 classic organic Google search results (these do not count as an AI-generated answer). Check the Google AI Mode tab for a dedicated AI answer.'
                : 'Google na klasičnem iskanju za del daljših poizvedb ne sproži AI povzetka. Spodaj so zgolj informativno prikazani top 3 klasični Google rezultati (ne štejejo kot AI odgovor). Za obvezen AI odgovor preverite zavihek Google AI Mode.'}
            </p>
          </div>
          <div className="space-y-2">
            {orgLines.map((line, lIdx) => (
              <div
                key={lIdx}
                className="p-2.5 rounded-lg border border-zinc-200/80 bg-white/80 text-xs text-zinc-700 leading-relaxed break-words"
              >
                {line}
              </div>
            ))}
          </div>
        </div>
      );
    }

    const hedgePatterns = [
      'nimam dostopa do podatkov v realnem času',
      'kot jezikovni model ne morem',
      'podatki morda niso točni',
      'ne morem potrditi',
      'nimam podatkov',
      'ni mogoče preveriti',
      'ne najdem zanesljivih',
      'as of my knowledge cutoff',
      'i do not have access',
      'i cannot verify',
    ];

    // Competitors to highlight (from AI judge if available, otherwise from observation)
    const competitorsList = activeJudgeResult?.competitors?.length
      ? activeJudgeResult.competitors
      : currentObs?.competitorsFound || [];
    const compNames = competitorsList.map((c) => c.name);

    const brandAliases = findBrandAliasesInText(
      text,
      brandName,
      targetUrl,
      activeJudgeResult?.detectionReason,
      activeJudgeResult?.evaluationSummary
    );

    const lines = text.split('\n');

    return (
      <div className="space-y-2.5 text-xs sm:text-sm leading-relaxed text-slate-800 ">
        {lines.map((line, lIdx) => {
          const trimmed = line.trim();
          if (!trimmed) {
            return <div key={lIdx} className="h-1.5" />;
          }

          // Check if this line is a source footnote / reference line
          const lower = trimmed.toLowerCase();
          const isSourceFootnote =
            lower.startsWith('*viri') ||
            lower.startsWith('* viri') ||
            lower.startsWith('**viri') ||
            lower.startsWith('viri:') ||
            lower.startsWith('vir:') ||
            lower.startsWith('*sources') ||
            lower.startsWith('sources:');

          if (isSourceFootnote) {
            // Render as a clean, styled footnote block
            return (
              <div
                key={lIdx}
                className="mt-3 pt-2.5 pb-2 px-3 rounded-lg bg-slate-100/80  border border-slate-200/80  text-[11px] text-slate-600  flex items-start space-x-2"
              >
                <span className="font-bold text-slate-700  shrink-0">Viri odgovora:</span>
                <span className="leading-normal">{renderLineWithLinks(trimmed.replace(/^[\*\-\#\s]*viri[^\:]*\:\s*/i, ''))}</span>
              </div>
            );
          }

          return (
            <p key={lIdx} className="leading-relaxed">
              {renderLineTokens(trimmed, brandAliases, compNames, hasBrandScopedHedge(currentObs) ? hedgePatterns : [])}
            </p>
          );
        })}
      </div>
    );
  };

  // Renders a line with markdown links parsed into clean clickable anchor tags
  const renderLineWithLinks = (line: string) => {
    // Match markdown links: [Anchor Text](URL)
    const linkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s\)]+)\)/g;
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = linkRegex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        parts.push(line.substring(lastIndex, match.index));
      }
      const anchor = match[1];
      const url = match[2];
      parts.push(
        <a
          key={match.index}
          href={url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center space-x-0.5 text-blue-600  hover:underline font-medium mx-0.5"
        >
          <span>{anchor}</span>
          <ExternalLink className="w-2.5 h-2.5 opacity-60 inline" />
        </a>
      );
      lastIndex = linkRegex.lastIndex;
    }

    if (lastIndex < line.length) {
      parts.push(line.substring(lastIndex));
    }

    return parts;
  };

  // Parses line tokens: handles **bold**, [link](url), and highlights brand / competitors / hedges ONLY in plain text
  const renderLineTokens = (
    line: string,
    brandAliases: string[],
    competitors: string[],
    hedgePhrases: string[]
  ) => {
    // Regex for markdown links or bold segments or plain text
    const tokenRegex = /(\[([^\]]+)\]\((https?:\/\/[^\s\)]+)\)|\*\*([^*]+)\*\*)/g;
    const elements: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = tokenRegex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        const plain = line.substring(lastIndex, match.index);
        elements.push(highlightPlainText(plain, brandAliases, competitors, hedgePhrases, `p-${lastIndex}`));
      }

      if (match[2] && match[3]) {
        // Markdown Link [anchor](url)
        const anchor = match[2];
        const url = match[3];
        const isBrandLink = brandAliases.some(
          (b) => b.toLowerCase() === anchor.toLowerCase() || anchor.toLowerCase().includes(b.toLowerCase())
        );

        if (isBrandLink) {
          elements.push(
            <a
              key={`link-${match.index}`}
              href={url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center space-x-1 bg-emerald-100 text-emerald-950 border border-emerald-300 px-1.5 py-0.5 rounded font-bold shadow-xs hover:bg-emerald-200 transition-colors mx-0.5"
              title="Povezava na vašo spletno stran"
            >
              <span>{anchor}</span>
              <ExternalLink className="w-2.5 h-2.5 opacity-70 inline" />
            </a>
          );
        } else {
          elements.push(
            <a
              key={`link-${match.index}`}
              href={url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center space-x-0.5 text-blue-600  hover:underline font-semibold mx-0.5"
            >
              <span>{anchor}</span>
              <ExternalLink className="w-2.5 h-2.5 opacity-70 inline" />
            </a>
          );
        }
      } else if (match[4]) {
        // Bold **text**
        const boldText = match[4];
        elements.push(
          <strong key={`b-${match.index}`} className="font-bold text-slate-900 ">
            {highlightPlainText(boldText, brandAliases, competitors, hedgePhrases, `b-${match.index}`)}
          </strong>
        );
      }

      lastIndex = tokenRegex.lastIndex;
    }

    if (lastIndex < line.length) {
      elements.push(highlightPlainText(line.substring(lastIndex), brandAliases, competitors, hedgePhrases, `p-end`));
    }

    return elements;
  };

  // Highlights brand, competitor, or hedge words only inside regular text tokens
  const highlightPlainText = (
    text: string,
    brandAliases: string[],
    competitors: string[],
    hedgePhrases: string[],
    keyPrefix: string
  ) => {
    if (!text) return null;

    const validBrandAliases = brandAliases
      .filter((b) => b && b.trim().length >= 2)
      .sort((a, b) => b.length - a.length);

    const brandSafe = validBrandAliases.map(escapeRegExp).join('|');
    const compSafe = competitors.filter(Boolean).sort((a, b) => b.length - a.length).map(escapeRegExp).join('|');
    const hedgeSafe = hedgePhrases.map(escapeRegExp).join('|');

    const combinedPatterns: string[] = [];
    if (brandSafe) combinedPatterns.push(`(?<brand>\\b(?:${brandSafe})\\b)`);
    if (compSafe) combinedPatterns.push(`(?<comp>\\b(?:${compSafe})\\b)`);
    if (hedgeSafe) combinedPatterns.push(`(?<hedge>\\b(?:${hedgeSafe})\\b)`);

    if (combinedPatterns.length === 0) {
      return text;
    }

    const regex = new RegExp(combinedPatterns.join('|'), 'gi');
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parts.push(text.substring(lastIndex, match.index));
      }

      const matchedText = match[0];
      const lower = matchedText.toLowerCase();

      const isBrand = validBrandAliases.some((b) => {
        const bLow = b.toLowerCase();
        return lower === bLow || lower.replace(/[^a-z0-9čšžćđ]/gi, '') === bLow.replace(/[^a-z0-9čšžćđ]/gi, '');
      });

      if (isBrand) {
        parts.push(
          <mark
            key={`${keyPrefix}-brand-${match.index}`}
            className="bg-emerald-100 text-emerald-950 px-1 py-0.5 rounded font-bold border border-emerald-300 shadow-xs"
            title="Potrjena omemba vaše znamke"
          >
            {matchedText}
          </mark>
        );
      } else if (competitors.some((c) => c.toLowerCase() === lower)) {
        parts.push(
          <mark
            key={`${keyPrefix}-comp-${match.index}`}
            className="bg-purple-100 text-purple-950 px-1 py-0.5 rounded font-semibold border border-purple-200"
            title="Zaznan konkurent"
          >
            {matchedText}
          </mark>
        );
      } else {
        parts.push(
          <mark
            key={`${keyPrefix}-hedge-${match.index}`}
            className="bg-amber-100 text-amber-950 px-1 py-0.5 rounded font-medium border border-amber-300"
            title="Izraz negotovosti (AI ni prepričan o podatkih)"
          >
            {matchedText}
          </mark>
        );
      }

      lastIndex = regex.lastIndex;
    }

    if (lastIndex < text.length) {
      parts.push(text.substring(lastIndex));
    }

    return parts.length > 0 ? parts : text;
  };

  const activeCompetitors = (
    activeJudgeResult
      ? (activeJudgeResult.competitors || [])
      : (currentObservation?.competitorsFound || []).filter(
          (c) =>
            !c.name.toLowerCase().includes('vir') &&
            !c.name.toLowerCase().includes('podatk') &&
            !c.name.toLowerCase().includes('pregled')
        )
  ).filter(
    (c) =>
      !currentBrandAliases.some(
        (b) =>
          b.toLowerCase() === c.name.toLowerCase() ||
          c.name.toLowerCase().includes(b.toLowerCase())
      )
  );

  return (
    <div className="w-full space-y-4">
      <div className="surface-card p-5 sm:p-6 space-y-5 rounded-2xl border border-zinc-200/80  shadow-xs">
        {/* Header with Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-zinc-200/80 ">
          <div>
            <div className="flex items-center space-x-2.5">
              <h3 className="text-base font-bold text-zinc-900  tracking-tight">
                {isEn ? 'Raw AI Engine Responses' : 'Izvorni odgovori AI modelov'}
              </h3>
              {activeJudgeResult && (
                <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-blue-500/10  border border-blue-500/20  text-[10px] font-bold text-blue-700 ">
                  <ShieldCheck className="w-3 h-3 text-blue-600 " />
                  <span>{isEn ? 'AI Judge' : 'AI Sodnik'}</span>
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-500  mt-0.5">
              {isEn
                ? 'Inspect full customer-facing AI responses with highlights for your brand and competitors.'
                : 'Pregled celotnih odgovorov, ki jih prejmejo stranke, z označenimi omembami vašega podjetja in konkurence.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* AI Judge Manual Trigger */}
            <button
              type="button"
              onClick={handleRunAIJudge}
              disabled={isJudging || isRetrying || !currentObservation}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800   text-white  text-xs font-semibold shadow-sm transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50"
            >
              {isJudging ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{isEn ? 'AI analyzing...' : 'AI analizira...'}</span>
                </>
              ) : (
                <>
                  <Brain className="w-3.5 h-3.5" />
                  <span>
                    {activeJudgeResult
                      ? isEn
                        ? 'Re-evaluate with AI'
                        : 'Ponovna ocena odgovora'
                      : isEn
                      ? 'Auto-evaluate with AI'
                      : 'Samodejno oceni odgovor'}
                  </span>
                </>
              )}
            </button>

            <div className="hidden sm:flex items-center space-x-3 text-xs font-medium pl-2.5 border-l border-zinc-200 ">
              <span className="inline-flex items-center space-x-1.5 text-emerald-700 ">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>{isEn ? 'Brand' : 'Znamka'}</span>
              </span>
              <span className="inline-flex items-center space-x-1.5 text-purple-700 ">
                <span className="w-2 h-2 rounded-full bg-purple-500" />
                <span>{isEn ? 'Competitor' : 'Konkurent'}</span>
              </span>
              <span className="inline-flex items-center space-x-1.5 text-amber-700 ">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span>{isEn ? 'Warning' : 'Opozorilo'}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Retry Success / Feedback Toast */}
        {retryFeedback && (
          <div className="p-3 rounded-xl bg-emerald-500/[0.08]  border border-emerald-500/30 text-xs font-semibold text-emerald-800  flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600  shrink-0" />
            <span>{retryFeedback}</span>
          </div>
        )}

        {/* Hardware Engine Segmented Bar */}
        <div className="inline-flex p-1 rounded-xl bg-zinc-100  border border-zinc-200/80  shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] space-x-1 overflow-x-auto max-w-full">
          {availableEngines.map((engine) => {
            const isSelected = selectedEngine === engine;
            const col = getEngineColor(engine);
            return (
              <button
                key={engine}
                type="button"
                onClick={() => {
                  setSelectedEngine(engine);
                  setSelectedQueryIdx(0);
                }}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all inline-flex items-center space-x-2 cursor-pointer ${
                  isSelected
                    ? 'bg-white  text-zinc-900  shadow-xs border border-zinc-200/80 '
                    : 'border-transparent text-zinc-500  hover:text-zinc-900  hover:bg-zinc-200/40 '
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${col.dot}`} />
                <span>{engineLabel(engine)}</span>
              </button>
            );
          })}
        </div>

        {/* Query selection navigator */}
        {engineObservations.length > 1 && (
          <div className="space-y-2 pt-1 pb-1 border-t border-zinc-200/60">
            {/* Top row: Dropdown picker & Prev/Next buttons */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center space-x-2 min-w-0 flex-1">
                <span className="text-zinc-500 flex-shrink-0 text-[11px] font-mono uppercase tracking-wider font-semibold">
                  {isEn ? 'Prompt:' : 'Vprašanje:'}
                </span>
                <div className="relative min-w-0 flex-1 max-w-xl">
                  <select
                    value={selectedQueryIdx}
                    onChange={(e) => setSelectedQueryIdx(Number(e.target.value))}
                    aria-label={isEn ? 'Select prompt' : 'Izberi vprašanje'}
                    className="w-full truncate rounded-lg border border-zinc-200 bg-white py-1.5 pl-2.5 pr-8 text-xs font-medium text-zinc-800 shadow-2xs hover:border-zinc-300 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
                  >
                    {engineObservations.map((obs, idx) => (
                      <option key={idx} value={idx}>
                        #{idx + 1}: {obs.promptText} {hasBrandScopedHedge(obs) ? (isEn ? '⚠️ (Warning)' : '⚠️ (Opozorilo)') : (obs.cited || obs.isBrandMentioned) ? (isEn ? '✓ (Mentioned)' : '✓ (Omenjeno)') : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Prev / Next Steppers */}
              <div className="flex items-center space-x-1.5 shrink-0 self-end sm:self-center">
                <span className="text-[11px] font-mono text-zinc-500 mr-1">
                  {selectedQueryIdx + 1} / {engineObservations.length}
                </span>
                <button
                  type="button"
                  disabled={selectedQueryIdx === 0}
                  onClick={() => setSelectedQueryIdx((prev) => Math.max(0, prev - 1))}
                  className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-35 disabled:cursor-not-allowed shadow-2xs transition-all cursor-pointer active:scale-95"
                  title={isEn ? 'Previous prompt' : 'Prejšnje vprašanje'}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isEn ? 'Previous' : 'Prejšnje'}</span>
                </button>
                <button
                  type="button"
                  disabled={selectedQueryIdx === engineObservations.length - 1}
                  onClick={() => setSelectedQueryIdx((prev) => Math.min(engineObservations.length - 1, prev + 1))}
                  className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-white text-xs font-semibold text-zinc-700 hover:bg-zinc-100 disabled:opacity-35 disabled:cursor-not-allowed shadow-2xs transition-all cursor-pointer active:scale-95"
                  title={isEn ? 'Next prompt' : 'Naslednje vprašanje'}
                >
                  <span className="hidden sm:inline">{isEn ? 'Next' : 'Naslednje'}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Bottom row: Compact numbered pill badges */}
            <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 pt-0.5">
              {engineObservations.map((obs, idx) => {
                const isSelected = selectedQueryIdx === idx;
                const isCited = obs.cited || obs.isBrandMentioned;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedQueryIdx(idx)}
                    title={`#${idx + 1}: ${obs.promptText}${hasBrandScopedHedge(obs) ? ` (${isEn ? 'Warning' : 'Opozorilo'}: »${obs.hedgePhraseFound}«)` : ''}`}
                    className={`relative px-2.5 py-1 rounded-lg text-xs font-mono transition-all inline-flex items-center space-x-1 shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-zinc-900 text-white shadow-xs font-bold ring-2 ring-zinc-900/10'
                        : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/80 border border-zinc-200/70 font-medium'
                    }`}
                  >
                    <span>#{idx + 1}</span>
                    {hasBrandScopedHedge(obs) ? (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"
                        title={isEn ? 'AI uncertainty warning' : 'AI opozorilo o pomanjkanju podatkov'}
                      />
                    ) : isCited ? (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"
                        title={isEn ? 'Your brand was mentioned' : 'Vaša znamka je bila omenjena'}
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Active Query Details Banner */}
        {currentObservation && (() => {
          const isFailedObs = Boolean(
            currentObservation.status === 'api_error' ||
              currentObservation.status === 'missing_key' ||
              currentObservation.status === 'empty' ||
              !currentObservation.text ||
              !currentObservation.text.trim()
          );

          return (
            <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center space-x-2.5 min-w-0">
                <span className="px-2 py-0.5 rounded-md bg-zinc-200/70 text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-700 shrink-0">
                  {currentObservation.intent || (isEn ? 'Query' : 'Poizvedba')}
                </span>
                <span className="font-medium text-zinc-800 truncate">
                  "{currentObservation.promptText}"
                </span>
              </div>
              <button
                type="button"
                onClick={handleRetryQuery}
                disabled={isRetrying || isJudging}
                title={
                  isFailedObs
                    ? (isEn
                        ? 'Resend this failed prompt to this AI engine for free (0 credits)'
                        : 'Brezplačno ponovno pošlji to spodletelo vprašanje temu AI iskalniku (0 kreditov)')
                    : (isEn
                        ? 'Resend this exact prompt to this AI engine and refresh score (costs 1 credit)'
                        : 'Ponovno pošlji točno to vprašanje temu AI iskalniku in posodobi oceno (porabi 1 kredit)')
                }
                className={`shrink-0 inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold shadow-2xs transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer ${
                  isFailedObs
                    ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800'
                    : 'bg-white hover:bg-zinc-100 border-zinc-200/90 text-zinc-750'
                }`}
              >
                <RotateCcw
                  className={`w-3.5 h-3.5 ${
                    isRetrying
                      ? 'animate-spin text-emerald-600'
                      : isFailedObs
                      ? 'text-emerald-600'
                      : 'text-zinc-500'
                  }`}
                />
                <span>
                  {isRetrying
                    ? (isEn ? 'Refreshing...' : 'Osvežujem...')
                    : isFailedObs
                    ? (isEn ? 'Retry prompt (Free)' : 'Ponovi vprašanje (Brezplačno)')
                    : (isEn ? 'Retry prompt (🪙 1 credit)' : 'Ponovi vprašanje (🪙 1 kredit)')}
                </span>
              </button>
            </div>
          );
        })()}

        {/* AI Judge Insight Banner (If evaluated) */}
        {activeJudgeResult && (
          <div className="p-4 rounded-xl bg-blue-500/[0.06]  border border-blue-500/20  space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 font-bold text-blue-900 ">
                <Brain className="w-4 h-4 text-blue-600 " />
                <span>{isEn ? 'AI Judge Verdict:' : 'Ugotovitev AI Sodnika:'}</span>
              </div>
              <span className="text-[11px] font-semibold text-blue-700  font-mono">
                {isEn ? 'Confidence' : 'Zaupanje'}: {Math.round(activeJudgeResult.confidence * 100)} %
              </span>
            </div>
            <p className="text-zinc-700  leading-relaxed font-medium">
              {activeJudgeResult.detectionReason}
            </p>
            {activeJudgeResult.keyHighlights?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {activeJudgeResult.keyHighlights.map((h, hIdx) => (
                  <span
                    key={hIdx}
                    className="px-2 py-0.5 rounded-md bg-white  border border-blue-500/20  text-[11px] text-blue-800  font-mono"
                  >
                    • {h}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {judgeError && (
          <div className="p-3 rounded-xl bg-rose-500/[0.08]  border border-rose-500/30 text-xs text-rose-700 ">
            {judgeError}
          </div>
        )}

        {/* Content View */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-8 p-4 sm:p-5 rounded-xl border border-zinc-200/80  bg-zinc-50/70  max-h-[480px] overflow-y-auto">
            {currentObservation ? (
              renderFormattedMarkdown(currentObservation.text, currentObservation)
            ) : (
              <p className="text-xs text-zinc-400">{isEn ? 'No data for this query.' : 'Ni podatka za to poizvedbo.'}</p>
            )}
          </div>

          {/* Telemetry Sidebar */}
          <div className="md:col-span-4 space-y-2.5 text-xs">
            <div className="p-4 rounded-xl border border-zinc-200/80  bg-white  space-y-2.5">
              <div className="font-bold text-zinc-900  border-b border-zinc-100  pb-2 flex items-center justify-between">
                <span>{isEn ? 'Findings for this prompt' : 'Ugotovitve za to vprašanje'}</span>
                {activeJudgeResult ? (
                  <span className="text-[10px] text-blue-600  font-semibold">{isEn ? 'AI Judge' : 'AI Sodnik'}</span>
                ) : (
                  <span className="text-[10px] text-zinc-400 font-normal">{isEn ? 'Automated scan' : 'Samodejni pregled'}</span>
                )}
              </div>

              <div className="flex items-center justify-between">
                <span className="text-zinc-500 ">{isEn ? 'Brand recommendation:' : 'Priporočilo podjetja:'}</span>
                <span className="font-semibold">
                  {(activeJudgeResult ? activeJudgeResult.isBrandRecommended : currentObservation?.cited) ? (
                    <span className="text-emerald-600  inline-flex items-center space-x-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Recommended' : 'Priporočeno'}</span>
                    </span>
                  ) : (activeJudgeResult ? activeJudgeResult.isBrandMentioned : (currentObservation?.status === 'success' && currentBrandAliases.some((b) => currentObservation?.text.toLowerCase().includes(b.toLowerCase())))) ? (
                    <span className="text-blue-600  inline-flex items-center space-x-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Mentioned in options' : 'Omenjeno med možnostmi'}</span>
                    </span>
                  ) : (
                    <span className="text-rose-600  inline-flex items-center space-x-1">
                      <XCircle className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Not mentioned' : 'Ni navedeno'}</span>
                    </span>
                  )}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-zinc-500 ">{isEn ? 'Direct link:' : 'Klikljiva povezava:'}</span>
                <span className="font-semibold">
                  {(activeJudgeResult ? activeJudgeResult.isSourceCitation : currentObservation?.isSourceCitation) ? (
                    <span className="text-emerald-600  font-mono">
                      {isEn ? 'Link included' : 'Povezava vključena'}
                    </span>
                  ) : (
                    <span className="text-zinc-400 font-mono">{isEn ? 'No link' : 'Brez povezave'}</span>
                  )}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-zinc-500 ">{isEn ? 'Rank in response:' : 'Mesto na seznamu:'}</span>
                <span className="font-bold text-zinc-900  font-mono">
                  {(() => {
                    const pos = (() => {
                      if (activeJudgeResult?.brandPosition && activeJudgeResult.brandPosition > 0) {
                        return activeJudgeResult.brandPosition;
                      }
                      if (currentObservation?.position && currentObservation.position > 0) {
                        return currentObservation.position;
                      }
                      // Direct text fallback: check if company is numbered as ### 1. or 1.
                      const text = currentObservation?.text || '';
                      const lines = text.split('\n');
                      for (const l of lines) {
                        const m = l.trim().match(/^(?:#{1,4}\s*|\*{1,2})?(\d+)[\.\)]\s*(.*)/i);
                        if (
                          m &&
                          currentBrandAliases.some((b) =>
                            m[2].toLowerCase().includes(b.toLowerCase())
                          )
                        ) {
                          const n = parseInt(m[1], 10);
                          if (!isNaN(n) && n > 0) return n;
                        }
                      }
                      return null;
                    })();

                    return pos && pos > 0 ? (
                      <span className="px-2 py-0.5 rounded text-[11px] font-bold font-mono bg-emerald-500/10 text-emerald-700 border border-emerald-500/20">
                        {isEn ? `Rank #${pos}` : `#${pos} Mesto`}
                      </span>
                    ) : (
                      <span className="text-zinc-400 font-normal text-[11px]">
                        {isEn ? 'Mentioned in body' : 'Navedeno v besedilu'}
                      </span>
                    );
                  })()}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-zinc-500 ">{isEn ? 'Sentiment tone:' : 'Zven odgovora (ton):'}</span>
                <span className="font-semibold capitalize">
                  {(() => {
                    const sent = activeJudgeResult ? activeJudgeResult.sentiment : currentObservation?.sentiment;
                    if (sent === 'positive') return <span className="text-emerald-600 ">{isEn ? 'Positive' : 'Pozitiven'}</span>;
                    if (sent === 'negative') return <span className="text-rose-600 ">{isEn ? 'Negative' : 'Negativen'}</span>;
                    return <span className="text-zinc-500">{isEn ? 'Neutral' : 'Nevtralen'}</span>;
                  })()}
                </span>
              </div>

              {hasBrandScopedHedge(currentObservation) && (
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500 ">{isEn ? 'Uncertainty warning:' : 'Opozorilo o pomanjkanju podatkov:'}</span>
                  <span className="font-semibold">
                    <span className="text-amber-600 ">{isEn ? 'Detected (AI uncertain about brand)' : 'Zaznano (AI dvomi o znamki)'}</span>
                  </span>
                </div>
              )}
            </div>

            {/* Competitors detected in this response */}
            {activeCompetitors.length > 0 && (
              <div className="p-3 rounded-xl border border-purple-500/20  bg-purple-500/[0.05]  space-y-1.5">
                <div className="text-[11px] font-bold text-purple-900 ">
                  {isEn
                    ? `Competitors detected in response (${activeCompetitors.length}):`
                    : `Zaznani konkurenti v odgovoru (${activeCompetitors.length}):`}
                </div>
                <div className="flex flex-wrap gap-1">
                  {activeCompetitors.map((c, cIdx) => (
                    <span
                      key={cIdx}
                      className="px-2 py-0.5 rounded bg-white  border border-purple-500/20  text-[11px] text-purple-900  font-medium"
                    >
                      {c.position && c.position > 0 ? `#${c.position} ` : ''}{c.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Cited Sources in this response */}
            {(() => {
              const validSources = (currentObservation?.citedSources || []).filter(isExternalWebCitation);
              if (validSources.length === 0) return null;
              return (
                <div className="p-3 rounded-xl border border-zinc-200/80 bg-zinc-50/50 space-y-1.5">
                  <div className="text-[11px] font-bold text-zinc-700">
                    {isEn ? `Cited sources (${validSources.length}):` : `Uporabljeni viri (${validSources.length}):`}
                  </div>
                  <div className="space-y-1 overflow-hidden">
                    {validSources.slice(0, 3).map((s, sIdx) => {
                      const clean = cleanCitationDomain(s) || s.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
                      const href = s.startsWith('http') ? s : `https://${s}`;
                      return (
                        <a
                          key={sIdx}
                          href={href}
                          target="_blank"
                          rel="noreferrer"
                          className="block text-[11px] font-mono text-blue-600 hover:underline truncate"
                        >
                          • {clean}
                        </a>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}

function escapeRegExp(string: string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}