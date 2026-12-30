import { NextRequest, NextResponse } from 'next/server';
import { SiteCrawler } from '@/lib/engine/crawler';
import { AIOrchestrator } from '@/lib/engine/orchestrator';
import { ResponseParser } from '@/lib/engine/parser';
import { GEOScorer } from '@/lib/engine/scorer';
import { PromptGenerator } from '@/lib/engine/prompt-generator';
import { BrandProfiler } from '@/lib/engine/brand-profiler';
import { DataStore } from '@/lib/db/store';
import { AuditConfig, SupportedEngine, CitationObservation } from '@/lib/types';
import { getSessionUser } from '@/lib/auth';
import { rateLimiter } from '@/lib/rate-limiter';
import { auditQueue } from '@/lib/engine/audit-queue';
import { sanitizeText, sanitizeUrl, sanitizeStringList } from '@/lib/security/sanitizer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Zahtevana je prijava' }, { status: 401 });
    }
    const spendCheck = await DataStore.canUserSpend(user.id);
    if (!spendCheck.allowed) {
      return NextResponse.json(
        {
          error: 'QUOTA_EXCEEDED',
          message: `Dosegli ste svoj testni limit ($${spendCheck.limitUsd.toFixed(2)} USD). Za nadaljevanje kontaktirajte skrbnika.`,
          spentUsd: spendCheck.spentUsd,
          limitUsd: spendCheck.limitUsd,
        },
        { status: 402 }
      );
    }

    const body: AuditConfig = await req.json();
    const {
      targetUrl: rawTargetUrl,
      brandName: rawBrandName,
      industry = 'general',
      location = 'Ljubljana',
      locale = 'sl',
      competitors = [],
      engines: rawEngines = ['chatgpt', 'gemini', 'perplexity', 'copilot'],
      useMock: rawUseMock = false,
      customPrompts = [],
      auditArchetype,
    } = body;

    // Strictly disallow fabricated mock audits in production unless user is admin
    const useMock = (user?.role === 'admin' || process.env.NODE_ENV !== 'production') ? Boolean(rawUseMock) : false;

    // Filter Claude and Ollama for non-admin test users
    const candidateEngines: SupportedEngine[] = Array.isArray(rawEngines) && rawEngines.length > 0
      ? (rawEngines as SupportedEngine[])
      : ['chatgpt', 'gemini', 'perplexity', 'copilot'];
    const engines: SupportedEngine[] = user?.role === 'admin'
      ? candidateEngines
      : candidateEngines.filter((e) => e !== 'claude' && e !== 'ollama');

    const cleanUrl = sanitizeUrl(rawTargetUrl, 250);
    const cleanBrand = sanitizeText(rawBrandName, 80);

    if (!cleanUrl || !cleanBrand) {
      return NextResponse.json({ error: 'targetUrl and brandName are required and must be valid' }, { status: 400 });
    }

    const targetUrl = cleanUrl;
    const brandName = cleanBrand;
    const auditDomain = cleanUrl.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/.*$/, '');

    const cleanCompetitors = sanitizeStringList(competitors, 20, 80);

    const clientIp = rateLimiter.getClientIp(req.headers);
    const clientId = user.id;

    let releaseSlot: (() => void) | null = null;
    try {
      releaseSlot = await auditQueue.acquire(clientId, {
        signal: req.signal,
        timeoutMs: 45_000,
      });

      // 1. Crawl Target Site
      const settings = await DataStore.getSettings();
      const crawler = new SiteCrawler(cleanUrl, locale);
      const crawlResult = await crawler.crawl({
        useMock,
        scrapingApiKey: settings?.scrapingApiKey,
      });

    // 2. Generate or Load Prompts
    let prompts = customPrompts.map((p) => ({ promptText: sanitizeText(p, 500), intent: 'custom', priority: 'high' }));
    if (prompts.length === 0) {
      prompts = PromptGenerator.generate({
        brandName: cleanBrand,
        industry: sanitizeText(industry, 80),
        location: sanitizeText(location, 60),
        localeCode: locale,
        crawlResult,
      });
    }

    // 3. Orchestrate AI Queries
    if (useMock) {
      const { TechnicalGeoAnalyzer } = await import('@/lib/engine/technical-geo-analyzer');
      const technicalAudit = TechnicalGeoAnalyzer.analyze(crawlResult);

      const skippedObs: CitationObservation[] = prompts.slice(0, 15).flatMap((p) =>
        engines.map((e) => ({
          engine: e as SupportedEngine,
          promptText: p.promptText,
          intent: p.intent,
          cited: false,
          isSourceCitation: false,
          position: null,
          citationType: null,
          sentiment: 'neutral' as const,
          detectionReason: 'Poizvedba ni bila poslana v AI modele (izbran je bil brezplačni $0 način "Samo tehnična GEO analiza").',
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
        targetUrl,
        brandName,
        industry: (body.industry as any) || 'general',
        location: (body.location as any) || 'Ljubljana',
        localeCode: locale || 'sl',
        crawlResult,
        observations: skippedObs,
        enginesFailed: [],
        auditArchetype: (body.auditArchetype as any) || 'raw_discovery',
      });

      emptyScore.isTechnicalOnly = true;
      emptyScore.isSimulation = true;
      emptyScore.locale = locale || 'sl';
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

      return NextResponse.json(emptyScore);
    }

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
      customSystemPrompt: body.systemPrompt || savedSettings.customSystemPrompt,
      forceMock: false,
    });

    const parser = new ResponseParser(brandName, targetUrl, locale);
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
        promptText: `Firecrawl crawl for ${targetUrl}`,
        targetDomain: auditDomain,
        costUsd: 0.005,
        tokensIn: 0,
        tokensOut: 0,
        userId: user?.id,
      });
    }

    // Query in controlled parallel batches (3 prompts × N engines)
    const auditPrompts = prompts.slice(0, 15);
    const AUDIT_BATCH_SIZE = 3;
    for (let bIdx = 0; bIdx < auditPrompts.length; bIdx += AUDIT_BATCH_SIZE) {
      const promptBatch = auditPrompts.slice(bIdx, bIdx + AUDIT_BATCH_SIZE);
      await Promise.all(
        promptBatch.flatMap((p) =>
          engines.map(async (engine) => {
            try {
              const aiRes = await orchestrator.query(p.promptText, engine as SupportedEngine, {
                brandName,
                brandUrl: targetUrl,
                systemPrompt: body.systemPrompt || savedSettings.customSystemPrompt,
                bypassCache: true,
              });
              const obs = parser.parse(aiRes, p.intent);
              observations.push(obs);

              const { calculateCallCost } = await import('@/lib/engine/pricing');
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

              if (!useMock) {
                void DataStore.recordApiCall({
                  engine: aiRes.engine,
                  model: aiRes.model,
                  status: (aiRes.status === 'missing_key' || aiRes.status === 'api_error') ? 'failed' : 'success',
                  errorMessage: aiRes.errorMessage,
                  promptText: p.promptText,
                  targetDomain: auditDomain,
                  costUsd: callCost,
                  tokensIn: aiRes.tokensIn,
                  tokensOut: aiRes.tokensOut,
                  latencyMs: aiRes.latencyMs,
                  userId: user?.id,
                });
              }

              if (aiRes.status === 'missing_key' || aiRes.status === 'api_error') {
                if (!enginesFailed.includes(engine)) enginesFailed.push(engine);
              }
            } catch (err: any) {
              if (!enginesFailed.includes(engine)) enginesFailed.push(engine);
              if (!useMock) {
                void DataStore.recordApiCall({
                  engine: engine.toLowerCase(),
                  model: 'unknown',
                  status: 'failed',
                  errorMessage: err?.message || String(err),
                  promptText: p.promptText,
                  targetDomain: auditDomain,
                  userId: user?.id,
                });
              }
            }
          })
        )
      );

      if (!useMock && bIdx + AUDIT_BATCH_SIZE < auditPrompts.length) {
        await new Promise((r) => setTimeout(r, 400));
      }
    }

    // 3.5. AI Contextual Judge Evaluation (Batch Mode parity with /api/audit/stream)
    const evaluatableObs = observations
      .map((obs, idx) => ({ obs, idx }))
      .filter(({ obs }) => !obs.isOrganicFallback && obs.text && obs.text.trim().length > 30);

    if (evaluatableObs.length > 0 && !useMock) {
      try {
        const { AIJudge } = await import('@/lib/engine/ai-judge');
        const { isExternalWebCitation } = await import('@/lib/analytics/aggregate');
        const batchResult = await AIJudge.evaluateBatch({
          items: evaluatableObs.map(({ obs, idx }) => ({
            id: idx,
            prompt: obs.promptText,
            text: obs.text,
            engine: obs.engine,
            intent: obs.intent,
          })),
          brandName,
          targetUrl,
          archetype: auditArchetype === 'trust_reputation' ? 'trust_reputation' : 'raw_discovery',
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
            if (!obs.cited) obs.matchedSpan = null;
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
      } catch {
        // Fallback silently to heuristic ResponseParser results
      }
    }

    // Aggregate spend breakdown by engine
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
      totalCostUsd,
      totalTokensIn,
      totalTokensOut,
      breakdown: Array.from(breakdownMap.values()),
    };

    // 4. Calculate Final Composite GEO Score
    const rawResult = GEOScorer.calculate({
      targetUrl,
      brandName,
      industry,
      location,
      localeCode: locale,
      crawlResult,
      observations,
      enginesFailed,
      auditArchetype,
    });

    let brandProfile = undefined;
    try {
      brandProfile = await BrandProfiler.generate({
        brandName,
        targetUrl,
        industry,
        observations,
        crawledContent: crawlResult?.deepContentText || [crawlResult?.pageTitle, crawlResult?.metaDescription].filter(Boolean).join(' - ') || '',
        competitors: rawResult.competitorLeaderboard?.map((c) => c.name) || [],
        userId: user?.id,
      });
    } catch (profErr) {
      console.warn('Brand profiling synthesis error:', profErr);
    }

    const auditResult = {
      ...rawResult,
      auditArchetype: auditArchetype || rawResult.auditArchetype || 'raw_discovery',
      spendTracking,
      brandProfile,
    };

    // 5. Persist to local store
    await DataStore.saveAudit(auditResult, user?.id);
    if (user && spendTracking?.totalCostUsd) {
      await DataStore.recordUserSpend(user.id, spendTracking.totalCostUsd);
    }

      return NextResponse.json(auditResult);
    } finally {
      if (releaseSlot) {
        try {
          releaseSlot();
        } catch {
          // ignore
        }
      }
    }
  } catch (err: any) {
    console.error('Audit API error:', err);
    return NextResponse.json({ error: 'Internal audit execution failure' }, { status: 500 });
  }
}