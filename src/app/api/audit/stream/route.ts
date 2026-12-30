import { NextRequest } from 'next/server';
import { SiteCrawler } from '@/lib/engine/crawler';
import { AIOrchestrator } from '@/lib/engine/orchestrator';
import { ResponseParser } from '@/lib/engine/parser';
import { GEOScorer } from '@/lib/engine/scorer';
import { PromptGenerator } from '@/lib/engine/prompt-generator';
import { isPlaceholderPromptList } from '@/lib/engine/prompt-validation';
import { BrandProfiler } from '@/lib/engine/brand-profiler';
import { DataStore } from '@/lib/db/store';
import { SupportedEngine, CitationObservation } from '@/lib/types';
import { rateLimiter } from '@/lib/rate-limiter';
import { getSessionUser } from '@/lib/auth';
import { auditQueue } from '@/lib/engine/audit-queue';
import { isExternalWebCitation } from '@/lib/analytics/aggregate';
import { sanitizeText, sanitizeUrl, sanitizeStringList } from '@/lib/security/sanitizer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) {
    return new Response(
      JSON.stringify({ error: 'Zahtevana je prijava' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } }
    );
  }
  const estimatedHoldUsd = user.role === 'admin' ? 0 : 0.05;
  const reserveCheck = await DataStore.reserveUserSpend(user.id, estimatedHoldUsd);
  if (!reserveCheck.allowed) {
    const spendCheck = await DataStore.canUserSpend(user.id);
    return new Response(
      JSON.stringify({
        error: 'QUOTA_EXCEEDED',
        message: `Dosegli ste svoj testni limit ($${spendCheck.limitUsd.toFixed(2)} USD). Za nadaljevanje kontaktirajte skrbnika.`,
        spentUsd: spendCheck.spentUsd,
        limitUsd: spendCheck.limitUsd,
      }),
      { status: 402, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const clientIp = rateLimiter.getClientIp(req.headers);
  const limitCheck = await rateLimiter.check(`stream_${clientIp}`, 10, 10 * 60 * 1000);
  if (!limitCheck.allowed) {
    return new Response(
      JSON.stringify({ error: `Presegli ste omejitev revizij (največ 10 na 10 minut). Poskusite čez ${Math.ceil(limitCheck.resetMs / 1000)}s.` }),
      { status: 429, headers: { 'Content-Type': 'application/json' } }
    );
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return new Response(
      JSON.stringify({ error: 'Neveljavno JSON telo' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const cleanUrl = sanitizeUrl(body?.targetUrl, 250);
  const cleanBrand = sanitizeText(body?.brandName, 80);

  if (!cleanUrl || !cleanBrand) {
    return new Response(
      JSON.stringify({ error: 'targetUrl and brandName are required and must be valid' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const targetUrl = cleanUrl;
  const brandName = cleanBrand;

  const {
    industry = 'general',
    location = 'Ljubljana',
    locale = 'sl',
    responseLanguage = 'sl',
    marketCountry = 'Slovenija',
    engines: rawEngines = ['chatgpt', 'gemini', 'perplexity', 'copilot'],
    useMock: rawUseMock = false,
    customPrompts = [],
    seoKeywords = [],
    competitors = [],
    systemPrompt,
    companyId,
    auditArchetype,
  } = body;

  // BOLA / IDOR protection: Verify caller owns this company before binding audit
  let validatedCompanyId: string | undefined = undefined;
  if (companyId && typeof companyId === 'string') {
    const matched = await DataStore.getCompanyById(companyId, user.id, { ownOnly: true });
    if (!matched || (matched.userId && matched.userId !== user.id && user.role !== 'admin')) {
      return new Response(
        JSON.stringify({ error: 'Podjetje ne obstaja ali nimate pravic za revizijo tega podjetja.' }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }
    validatedCompanyId = matched.id;
  }

  // Strictly disallow fabricated mock audits in production unless user is admin
  const useMock = (user.role === 'admin' || process.env.NODE_ENV !== 'production') ? Boolean(rawUseMock) : false;

  const cleanIndustry = sanitizeText(industry, 80, 'general');
  const cleanLocation = sanitizeText(location, 60, 'Ljubljana');
  const cleanMarketCountry = sanitizeText(marketCountry, 60, 'Slovenija');
  const cleanSystemPrompt = typeof systemPrompt === 'string' ? sanitizeText(systemPrompt, 1000) : undefined;
  const cleanCompetitors = sanitizeStringList(competitors, 20, 80);
  const cleanSeoKeywords = sanitizeStringList(seoKeywords, 50, 80);

  // Filter Claude and Ollama for non-admin test users
  const candidateEngines: SupportedEngine[] = Array.isArray(rawEngines) && rawEngines.length > 0
    ? (rawEngines as SupportedEngine[])
    : ['chatgpt', 'gemini', 'perplexity', 'copilot'];
  const engines: SupportedEngine[] = user?.role === 'admin'
    ? candidateEngines
    : candidateEngines.filter((e) => e !== 'claude' && e !== 'ollama');

  const effectiveLang: 'sl' | 'en' = responseLanguage === 'en' || locale === 'en' ? 'en' : 'sl';

  const encoder = new TextEncoder();
  const stream = new TransformStream();
  const writer = stream.writable.getWriter();

  const sendEvent = async (type: string, data: any) => {
    try {
      await writer.write(encoder.encode(`data: ${JSON.stringify({ type, data })}\n\n`));
    } catch {
      // client disconnected
    }
  };

  // Run audit asynchronously inside the SSE pipeline
  (async () => {
    let releaseSlot: (() => void) | null = null;
    // Periodic SSE comment heartbeat prevents Cloudflare 524 idle proxy drops during long live scrapes (~62s Gemini)
    let keepaliveTimer: ReturnType<typeof setInterval> | null = setInterval(() => {
      void writer.write(encoder.encode(': keepalive\n\n')).catch(() => undefined);
    }, 15_000);
    try {
      const clientId = user.id;
      console.log(`[Audit Stream] Starting audit for ${cleanUrl} (${cleanBrand}) user=${clientId}`);

      await sendEvent('log', { message: `Preverjanje razpoložljivosti strežnika za ${cleanUrl}...`, progress: 1 });

      releaseSlot = await auditQueue.acquire(clientId, {
        role: user.role,
        signal: req.signal,
        onStatusUpdate: (position, totalQueued) => {
          sendEvent('log', {
            message: `Strežnik trenutno izvaja druge analize (ali vašo prejšnjo). Vaša analiza je v čakalni vrsti (mesto ${position}/${totalQueued}). Začetek takoj, ko se sprosti reža...`,
            progress: 2,
          });
        },
      });

      await sendEvent('log', { message: `Inicializacija GEO analize za ${cleanUrl}...`, progress: 5 });

      const settings = await DataStore.getSettings();
      await sendEvent('log', {
        message: useMock
          ? `Priprava simuliranih podatkov za ${cleanUrl}...`
          : settings?.scrapingApiKey
          ? `Zajem spletne strani ${cleanUrl} preko Firecrawl API...`
          : `Zajem spletne strani ${cleanUrl} (neposredni spletni klic)...`,
        progress: 15,
      });

      const crawler = new SiteCrawler(cleanUrl, effectiveLang);
      const crawlResult = await crawler.crawl({
        useMock,
        scrapingApiKey: settings?.scrapingApiKey,
      });

      const methodLabel =
        crawlResult.fetchMethod === 'firecrawl_api'
          ? 'Firecrawl API (JS Rendered)'
          : crawlResult.fetchMethod === 'fetch+cheerio'
          ? 'Direkten spletni zajem (HTTP)'
          : 'Simulacija (Mock)';

      await sendEvent('log', {
        message: `Zajem zaključen [${methodLabel}]: ${crawlResult.wordCount} besed, ${crawlResult.headingsCount} naslovov, ${crawlResult.detectedCategories?.length || 0} zaznanih kategorij.`,
        progress: 30,
      });

      // 2. Formulate Prompts (never allow generic placeholder questions on real AI audits)
      let promptsToUse: { promptText: string; intent: string }[] = [];
      if (Array.isArray(customPrompts) && customPrompts.length > 0) {
        const parsedCustom = customPrompts
          .map((cp: any) =>
            typeof cp === 'string'
              ? { promptText: sanitizeText(cp, 500), intent: 'custom' }
              : { promptText: sanitizeText(cp.promptText || '', 500), intent: sanitizeText(cp.intent || 'custom', 50) }
          )
          .filter((p) => p.promptText.trim().length > 0)
          .slice(0, 30);

        if (useMock || !isPlaceholderPromptList(parsedCustom)) {
          promptsToUse = parsedCustom;
          await sendEvent('log', { message: `Uporabljam ${promptsToUse.length} AI-pripravljenih iskalnih poizvedb.`, progress: 40 });
        } else {
          await sendEvent('log', { message: 'Zaznana splošna začasna vprašanja — zamenjujem z AI poizvedbami s spletne strani...', progress: 35 });
        }
      }

      if (promptsToUse.length === 0) {
        if (cleanSeoKeywords.length > 0) {
          promptsToUse = PromptGenerator.generateFromSeoKeywords({
            keywords: cleanSeoKeywords,
            brandName: cleanBrand,
            language: effectiveLang,
          });
          await sendEvent('log', { message: `Generiranih ${promptsToUse.length} poizvedb iz SEO ključnih besed za "${cleanBrand}"...`, progress: 40 });
        } else if (useMock) {
          promptsToUse = PromptGenerator.generate({
            brandName: cleanBrand,
            industry: cleanIndustry,
            location: cleanLocation,
            localeCode: effectiveLang,
            crawlResult,
          });
        } else {
          await sendEvent('log', { message: `AI sestavlja specifične poizvedbe za "${cleanBrand}" (${effectiveLang.toUpperCase()}) iz vsebine strani...`, progress: 40 });
          const aiGen = await PromptGenerator.generateWithAI({
            brandName: cleanBrand,
            targetUrl: cleanUrl,
            location: cleanLocation,
            localeCode: effectiveLang,
            responseLanguage: effectiveLang,
            crawlResult,
            archetypeType: auditArchetype === 'trust_reputation' ? 'trust_reputation' : 'raw_discovery',
            requireAi: true,
          });
          promptsToUse = aiGen.prompts.map((p) => ({
            promptText: p.promptText,
            intent: p.intent || 'commercial',
          }));
        }
      }
      await sendEvent('log', { message: `Pripravljenih ${promptsToUse.length} poizvedb za analizo.`, progress: 50 });

      // 3. Multi-Engine Querying
      // 2.5. Check if Technical-Only mode was selected
      if (useMock) {
        await sendEvent('log', {
          message: 'Izvedba tehničnega pregleda: Preverjanje dostopnosti za AI robote, podatkovnih oznak in čitljivosti vsebine...',
          progress: 60,
        });

        const { TechnicalGeoAnalyzer } = await import('@/lib/engine/technical-geo-analyzer');
        const technicalAudit = TechnicalGeoAnalyzer.analyze(crawlResult);

        await sendEvent('log', {
          message: `Tehnična analiza zaključena: Ocena ${technicalAudit.overallScore}/100 (Razred ${technicalAudit.grade}).`,
          progress: 90,
        });

        // Create empty observations marked as skipped in technical mode
        const skippedObs: CitationObservation[] = promptsToUse.slice(0, 15).flatMap((p) =>
          engines.map((e: any) => ({
            engine: e as SupportedEngine,
            promptText: p.promptText,
            intent: p.intent,
            cited: false,
            isSourceCitation: false,
            position: null,
            citationType: null,
            sentiment: 'neutral' as const,
            detectionReason: 'Poizvedba ni bila poslana v AI iskalnike (izbran je bil način "Samo tehnični GEO pregled").',
            confidence: 0,
            matchedSpan: null,
            hedgePhraseFound: null,
            status: 'empty' as const,
            text: '',
            competitorsFound: [],
            citedSources: [],
          }))
        );

        const emptyScore = GEOScorer.calculate({
          targetUrl: cleanUrl,
          brandName: cleanBrand,
          industry: cleanIndustry,
          location: cleanLocation,
          localeCode: effectiveLang,
          crawlResult,
          observations: skippedObs,
          enginesFailed: [],
          auditArchetype,
        });

        emptyScore.isTechnicalOnly = true;
        emptyScore.isSimulation = true;
        emptyScore.locale = effectiveLang;
        emptyScore.technicalAudit = technicalAudit;
        emptyScore.technicalGeoScore = technicalAudit.overallScore;
        emptyScore.liveVisibilityScore = 0;
        emptyScore.geoScore = technicalAudit.overallScore;
        emptyScore.grade = technicalAudit.grade;
        emptyScore.enginesUsed = [];
        emptyScore.observations = [];
        emptyScore.spendTracking = {
          isSimulation: true,
          totalCostUsd: 0,
          totalTokensIn: 0,
          totalTokensOut: 0,
          breakdown: [],
        };

        await DataStore.saveAudit(emptyScore, user?.id);
        if (user && estimatedHoldUsd > 0) {
          await DataStore.settleUserSpendHold(user.id, estimatedHoldUsd, 0, 'audit_technical_only_refund', {
            auditId: emptyScore.id,
            targetUrl: cleanUrl,
          }).catch(() => undefined);
        }

        await sendEvent('complete', emptyScore);
        return;
      }

      // 3. Query Real AI Engines
      const savedSettings = await DataStore.getSettings();
      const orchestrator = new AIOrchestrator({
        openaiApiKey: savedSettings.openaiApiKey,
        openaiModel: savedSettings.openaiModel,
        anthropicApiKey: savedSettings.anthropicApiKey,
        anthropicModel: savedSettings.anthropicModel,
        geminiApiKey: savedSettings.geminiApiKey,
        geminiModel: savedSettings.geminiModel,
        perplexityApiKey: savedSettings.perplexityApiKey,
        perplexityModel: savedSettings.perplexityModel,
        serpApiKey: savedSettings.serpApiKey,
        dataForSeoApiKey: savedSettings.dataForSeoApiKey,
        useDataForSeo: savedSettings.useDataForSeo,
        ollamaBaseUrl: savedSettings.ollamaBaseUrl,
        ollamaModel: savedSettings.ollamaModel,
        customSystemPrompt: cleanSystemPrompt || savedSettings.customSystemPrompt,
        forceMock: false,
      });

      const currentAuditId = `audit_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

      const parser = new ResponseParser(cleanBrand, cleanUrl, effectiveLang);
      const observations: CitationObservation[] = [];
      const enginesFailed: string[] = [];
      const callSpendList: { engine: import('@/lib/types').SpendSource; model: string; tokensIn: number; tokensOut: number; costUsd: number }[] = [];

      // Track Firecrawl scrape fee if Firecrawl API was used
      if (crawlResult.fetchMethod === 'firecrawl_api') {
        callSpendList.push({
          engine: 'firecrawl',
          model: 'firecrawl-v2-scrape',
          tokensIn: 0,
          tokensOut: 0,
          costUsd: 0.005,
        });
        void DataStore.recordApiCall({
          engine: 'firecrawl',
          model: 'firecrawl-v2-scrape',
          status: 'success',
          costUsd: 0.005,
          latencyMs: crawlResult.fetchTimeMs || 0,
          targetDomain: targetUrl.replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase(),
          auditId: currentAuditId,
          userId: user?.id,
        });
      }

      const querySubset = promptsToUse.slice(0, 15);
      const totalCalls = querySubset.length * engines.length;
      let completedCalls = 0;

      const { calculateCallCost } = await import('@/lib/engine/pricing');

      console.log(`[Audit Stream] Step 3/5: Running ${querySubset.length} queries across ${engines.length} engines (${totalCalls} total calls) for ${cleanUrl}...`);

      // Run queries in concurrent batches of prompts (3 concurrent prompts × N engines)
      // This drops total wall-clock duration from ~20 minutes down to ~2–3 minutes while respecting provider rate limits
      // Run 5 concurrent prompts per wave so 15 prompts complete in 3 waves (~2.5-3 min even with ~62s Gemini scrapes)
      const PROMPT_BATCH_SIZE = 5;
      for (let chunkStart = 0; chunkStart < querySubset.length; chunkStart += PROMPT_BATCH_SIZE) {
        const chunk = querySubset.slice(chunkStart, chunkStart + PROMPT_BATCH_SIZE);

        await Promise.all(
          chunk.flatMap((p, relIdx) => {
            const pIdx = chunkStart + relIdx;
            return engines.map(async (engine) => {
              const callStart = Date.now();
              try {
                const aiRes = await orchestrator.query(p.promptText, engine as SupportedEngine, {
                  brandName: cleanBrand,
                  brandUrl: cleanUrl,
                  systemPrompt: cleanSystemPrompt || savedSettings.customSystemPrompt,
                  responseLanguage: effectiveLang,
                  bypassCache: true,
                });
                const latencyMs = Date.now() - callStart;
                const obs = parser.parse(aiRes, p.intent);
                observations.push(obs);

                const callCost = aiRes.status === 'cached'
                  ? 0
                  : calculateCallCost(aiRes.engine, aiRes.model, aiRes.tokensIn, aiRes.tokensOut, useMock, aiRes.searchCallsCount || 0, aiRes.actualCostUsd);
                callSpendList.push({
                  engine: aiRes.engine,
                  model: aiRes.model,
                  tokensIn: aiRes.tokensIn,
                  tokensOut: aiRes.tokensOut,
                  costUsd: callCost,
                });

                completedCalls++;
                const progressPercent = 50 + Math.round((completedCalls / totalCalls) * 35);
                await sendEvent('log', {
                  message: `[${engine.toUpperCase()}] Vprašanje ${pIdx + 1}/${querySubset.length}: "${p.promptText.slice(0, 45)}..."`,
                  progress: progressPercent,
                });

                await sendEvent('observation', {
                  engine,
                  cited: obs.cited,
                  isSourceCitation: obs.isSourceCitation,
                  sentiment: obs.sentiment,
                  reason: obs.detectionReason,
                  competitors: obs.competitorsFound,
                  sources: obs.citedSources,
                  costUsd: callCost,
                  tokensIn: aiRes.tokensIn,
                  tokensOut: aiRes.tokensOut,
                });

                const isCallFailed = aiRes.status === 'missing_key' || aiRes.status === 'api_error';
                if (isCallFailed) {
                  if (!enginesFailed.includes(engine)) enginesFailed.push(engine);
                }

                // Record in persistent API call logs for admin panel observability
                void DataStore.recordApiCall({
                  engine,
                  model: aiRes.model,
                  status: isCallFailed ? 'failed' : 'success',
                  errorMessage: isCallFailed ? (aiRes.errorMessage || (aiRes.status === 'missing_key' ? 'Manjkajoč API ključ' : `API napaka ponudnika (HTTP ${aiRes.httpStatus || 500})`)) : undefined,
                  promptText: p.promptText,
                  targetDomain: targetUrl.replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase(),
                  costUsd: callCost,
                  tokensIn: aiRes.tokensIn,
                  tokensOut: aiRes.tokensOut,
                  latencyMs,
                  auditId: currentAuditId,
                  userId: user?.id,
                });
              } catch (callErr: any) {
                const latencyMs = Date.now() - callStart;
                completedCalls++;
                if (!enginesFailed.includes(engine)) enginesFailed.push(engine);
                const errMsg = callErr?.message || 'Prekinjena povezava';
                observations.push({
                  engine: engine as SupportedEngine,
                  promptText: p.promptText,
                  intent: p.intent,
                  cited: false,
                  isSourceCitation: false,
                  position: null,
                  citationType: null,
                  sentiment: 'neutral',
                  detectionReason: `Napaka pri poizvedbi: ${errMsg}`,
                  confidence: 0,
                  matchedSpan: null,
                  hedgePhraseFound: null,
                  status: 'api_error',
                  text: '',
                  competitorsFound: [],
                  citedSources: [],
                });

                // Record failed call in persistent API call logs
                void DataStore.recordApiCall({
                  engine,
                  model: 'unknown',
                  status: 'failed',
                  errorMessage: errMsg,
                  promptText: p.promptText,
                  targetDomain: targetUrl.replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase(),
                  costUsd: 0,
                  tokensIn: 0,
                  tokensOut: 0,
                  latencyMs,
                  auditId: currentAuditId,
                  userId: user?.id,
                });
              }
            });
          })
        );

        // Gentle pacing between batches to avoid hitting provider rate limits
        if (!useMock && chunkStart + PROMPT_BATCH_SIZE < querySubset.length) {
          await new Promise((r) => setTimeout(r, 500));
        }
      }
      console.log(`[Audit Stream] Step 3/5 complete: finished ${completedCalls}/${totalCalls} calls for ${targetUrl}`);

      // 3.5. AI Contextual Judge Evaluation (Batch Mode)
      // Run AI Judge in batch mode on non-empty observations to understand actual context and filter fake recommendations
      const evaluatableObs = observations
        .map((obs, idx) => ({ obs, idx }))
        .filter(({ obs }) => !obs.isOrganicFallback && obs.text && obs.text.trim().length > 30);

      if (evaluatableObs.length > 0 && !useMock) {
        try {
          const { AIJudge } = await import('@/lib/engine/ai-judge');
          const totalToJudge = evaluatableObs.length;

          await sendEvent('log', {
            message: `AI Sodnik preučuje kontekst ${totalToJudge} odgovorov v paketu...`,
            progress: 86,
          });

          const batchItems = evaluatableObs.map(({ obs, idx }) => ({
            id: idx,
            prompt: obs.promptText,
            text: obs.text,
            engine: obs.engine,
            intent: obs.intent,
          }));

          const batchResult = await AIJudge.evaluateBatch({
            items: batchItems,
            brandName,
            targetUrl,
            archetype: auditArchetype,
            chunkSize: 5,
          });

          for (const { obs, idx } of evaluatableObs) {
            const judgeResult = batchResult.results.get(idx);
            if (judgeResult) {
              obs.aiJudgeResult = judgeResult;
              obs.cited = judgeResult.isBrandRecommended;
              obs.position = judgeResult.brandPosition;
              obs.sentiment = judgeResult.sentiment;
              obs.detectionReason = judgeResult.detectionReason;
              obs.citationType = obs.cited ? (judgeResult.citationType || obs.citationType || 'mentioned') : null;
              obs.isSourceCitation = Boolean(obs.cited && (obs.isSourceCitation || judgeResult.isSourceCitation));
              obs.confidence = judgeResult.confidence ?? obs.confidence;
              if (!obs.cited) {
                obs.matchedSpan = null;
              } else if (!obs.matchedSpan && obs.text) {
                const bIdx = obs.text.toLowerCase().indexOf(cleanBrand.toLowerCase());
                if (bIdx !== -1) {
                  const sStart = Math.max(0, obs.text.lastIndexOf('.', bIdx) + 1);
                  const sEnd = obs.text.indexOf('.', bIdx + cleanBrand.length);
                  obs.matchedSpan = obs.text.slice(sStart, sEnd === -1 ? obs.text.length : sEnd + 1).trim();
                }
              }
              if (Array.isArray(judgeResult.competitors) && judgeResult.competitors.length > 0) {
                obs.competitorsFound = judgeResult.competitors;
              }
              if (Array.isArray(judgeResult.citedSources) && judgeResult.citedSources.length > 0) {
                const validJudgeSources = judgeResult.citedSources.filter(isExternalWebCitation);
                obs.citedSources = Array.from(new Set([...obs.citedSources.filter(isExternalWebCitation), ...validJudgeSources]));
              }
            }
          }

          if (batchResult.totalCostUsd || batchResult.totalTokensIn || batchResult.totalTokensOut) {
            callSpendList.push({
              engine: 'ai_judge',
              model: batchResult.judgeModelUsed || 'gpt-6-luna',
              tokensIn: batchResult.totalTokensIn || 0,
              tokensOut: batchResult.totalTokensOut || 0,
              costUsd: batchResult.totalCostUsd || 0,
            });
          }

          await sendEvent('log', {
            message: `AI Sodnik: uspešno ovrednotenih vseh ${totalToJudge} odgovorov.`,
            progress: 89,
          });
        } catch {
          // Fallback if judge module fails
        }
      }

      // Aggregate spend breakdown across all sources (Engines, Firecrawl, AI Judge)
      const breakdownMap = new Map<import('@/lib/types').SpendSource, import('@/lib/types').EngineSpend>();
      let totalCostUsd = 0;
      let totalTokensIn = 0;
      let totalTokensOut = 0;

      for (const item of callSpendList) {
        totalCostUsd += item.costUsd;
        totalTokensIn += item.tokensIn;
        totalTokensOut += item.tokensOut;

        const existing = breakdownMap.get(item.engine);
        if (existing) {
          existing.queriesCount += 1;
          existing.tokensIn += item.tokensIn;
          existing.tokensOut += item.tokensOut;
          existing.costUsd += item.costUsd;
        } else {
          breakdownMap.set(item.engine, {
            engine: item.engine,
            model: item.model,
            queriesCount: 1,
            tokensIn: item.tokensIn,
            tokensOut: item.tokensOut,
            costUsd: item.costUsd,
          });
        }
      }

      const spendTracking: import('@/lib/types').SpendTracking = {
        isSimulation: !!useMock,
        totalCostUsd: Math.round(totalCostUsd * 10000) / 10000,
        totalTokensIn,
        totalTokensOut,
        breakdown: Array.from(breakdownMap.values()),
      };

      await sendEvent('log', {
        message: 'Vsi AI iskalniki so uspešno zaključili odgovarjanje na vprašanja.',
        progress: 89,
      });

      // 4. Score Calculation
      await sendEvent('log', { message: 'Izračunavam oceno vidnosti in pripravljam praktične nasvete...', progress: 90 });
      const rawResult = GEOScorer.calculate({
        targetUrl: cleanUrl,
        brandName: cleanBrand,
        industry: cleanIndustry,
        location: cleanLocation,
        localeCode: effectiveLang,
        crawlResult,
        observations,
        enginesFailed,
        auditArchetype,
      });

      await sendEvent('log', { message: 'Profiliranje narativa znamke: sintetiziram atribute in primerjavo z AI profilom...', progress: 94 });

      let brandProfile = undefined;
      try {
        brandProfile = await BrandProfiler.generate({
          brandName: cleanBrand,
          targetUrl: cleanUrl,
          industry: cleanIndustry,
          observations,
          crawledContent: crawlResult?.deepContentText || [crawlResult?.pageTitle, crawlResult?.metaDescription].filter(Boolean).join(' - ') || '',
          competitors: cleanCompetitors.length > 0
            ? cleanCompetitors
            : (rawResult.competitorLeaderboard?.map((c) => c.name) || []),
          userId: user?.id,
        });
      } catch (profErr) {
        console.warn('[Audit Stream] Brand profiling error:', profErr);
      }

      const auditResult = {
        ...rawResult,
        brandProfile,
        auditArchetype: auditArchetype || rawResult.auditArchetype || 'raw_discovery',
        config: {
          targetUrl: cleanUrl,
          brandName: cleanBrand,
          industry: cleanIndustry,
          location: cleanLocation,
          locale: effectiveLang,
          responseLanguage: effectiveLang,
          marketCountry: cleanMarketCountry,
          competitors: cleanCompetitors.length > 0
            ? cleanCompetitors
            : (crawlResult.suggestedCompetitors || []).map((c: any) => typeof c === 'string' ? c : c?.name).filter(Boolean),
          seoKeywords: cleanSeoKeywords,
          engines,
        },
        responseLanguage: effectiveLang,
        marketCountry: cleanMarketCountry,
        seoKeywords: Array.isArray(seoKeywords) ? seoKeywords : [],
        spendTracking,
        companyId: validatedCompanyId || undefined,
      };

      console.log(`[Audit Stream] Successfully completed audit for ${targetUrl} (${brandName}), saving to DB...`);
      await DataStore.saveAudit(auditResult, user?.id);
      if (user && (estimatedHoldUsd > 0 || (spendTracking?.totalCostUsd || 0) > 0)) {
        await DataStore.settleUserSpendHold(user.id, estimatedHoldUsd, spendTracking?.totalCostUsd || 0, 'audit', {
          auditId: auditResult.id,
          targetUrl: cleanUrl,
        });
      }
      console.log(`[Audit Stream] Saved audit ${auditResult.id} for user=${user?.id}`);

      // Auto-sync confirmed audit prompts to the company profile so daily monitoring automatically uses them
      if (user?.id && promptsToUse && promptsToUse.length > 0) {
        try {
          const companies = await DataStore.getCompanies(user.id, { ownOnly: true });
          const domainClean = cleanUrl.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase();
          const matchedCompany = companies.find((c) =>
            (validatedCompanyId && c.id === validatedCompanyId) ||
            (c.targetUrl && c.targetUrl.toLowerCase().includes(domainClean)) ||
            (c.domain && c.domain.toLowerCase().includes(domainClean)) ||
            (c.name && c.name.toLowerCase() === cleanBrand.toLowerCase())
          );
          if (matchedCompany && (!matchedCompany.customPrompts || matchedCompany.customPrompts.length === 0 || isPlaceholderPromptList(matchedCompany.customPrompts))) {
            matchedCompany.customPrompts = promptsToUse.map((p) => ({
              promptText: p.promptText,
              intent: p.intent || 'discovery',
            }));
            await DataStore.saveCompany(matchedCompany, user.id);
            console.log(`[Audit Stream] Auto-synced ${promptsToUse.length} audit prompts to company ${matchedCompany.name}`);
          }
        } catch (syncErr) {
          console.warn('[Audit Stream] Failed to auto-sync prompts to company:', syncErr);
        }
      }

      await sendEvent('complete', auditResult);
    } catch (err: any) {
      if (user && estimatedHoldUsd > 0) {
        await DataStore.settleUserSpendHold(user.id, estimatedHoldUsd, 0, 'audit_failure_refund', {
          error: err?.message,
        }).catch(() => undefined);
      }
      console.error(`[Audit Stream Error] Failed audit for ${targetUrl} user=${user?.id}:`, err);
      await sendEvent('error', { message: err.message || 'Audit execution error' });
    } finally {
      if (keepaliveTimer) {
        clearInterval(keepaliveTimer);
        keepaliveTimer = null;
      }
      if (releaseSlot) {
        try {
          releaseSlot();
        } catch {
          // ignore
        }
      }
      try {
        await writer.close();
      } catch {
        // stream already closed
      }
    }
  })();

  return new Response(stream.readable, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
    },
  });
}