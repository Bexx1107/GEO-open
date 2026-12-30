/**
 * Opt-in periodic monitoring ("mini scan": 5 questions × selected AI engines per site).
 *
 * Business rule: daily monitoring is OFF by default for every site. When enabled by a paying user,
 * real execution cost deducts from the user's unified credit pool (monthly first, then bonus) via
 * DataStore.canUserSpend + DataStore.recordUserSpend and pauses cleanly at 0 credits.
 */
import crypto from 'crypto';
import { query, queryOne } from '@/lib/db/pool';
import { DataStore } from '@/lib/db/store';
import { AIOrchestrator } from '@/lib/engine/orchestrator';
import { AIJudge } from '@/lib/engine/ai-judge';
import { calculateCallCost } from '@/lib/engine/pricing';
import { getPlanLimits } from '@/lib/constants/plans';
import type { CompanyProfile, SupportedEngine, GEOScoreResult, CitationObservation, CrawlResult } from '@/lib/types';
import { MONITORING_ENGINES, monitoringRunToAudit } from './monitoring-audit';
import { PromptGenerator } from './prompt-generator';
import { ResponseParser } from './parser';
import { GEOScorer } from './scorer';
import { isExternalWebCitation } from '../analytics/aggregate';
export { MONITORING_ENGINES, monitoringRunToAudit };

export const MONITORING_PROMPTS_PER_RUN = 5;
/** Hours of slack so a cron that fires slightly early/late never skips a day. */
const SLACK_HOURS = 2;

export interface MonitoringRunSummary {
  companyId: string;
  userId: string;
  score: number | null;
  costUsd: number;
  skipped?: string;
}

export function buildMonitoringPrompts(
  company: CompanyProfile,
  count = MONITORING_PROMPTS_PER_RUN,
  crawlResult?: CrawlResult
): string[] {
  const custom = (company.customPrompts || []).map((p: any) => (typeof p === 'string' ? p : p.promptText)).filter(Boolean);
  if (custom.length >= count) return custom.slice(0, count);

  const generated = PromptGenerator.generate({
    brandName: company.name,
    industry: company.industry,
    location: company.location,
    localeCode: company.locale || 'sl',
    crawlResult,
    archetypeType: company.auditArchetype === 'trust_reputation' ? 'trust_reputation' : 'raw_discovery',
    targetCount: count,
  });

  const texts = generated.map((g) => g.promptText).filter(Boolean);
  return [...custom, ...texts].slice(0, count);
}

async function isDue(companyId: string, intervalDays: number): Promise<boolean> {
  const row = await queryOne<{ ts: string }>(
    `SELECT ts FROM monitoring_runs WHERE company_id = $1 ORDER BY ts DESC LIMIT 1`,
    [companyId]
  );
  if (!row) {
    // If it has never run before, only consider due if the company has at least 1 existing baseline audit
    const hasAudit = await queryOne(
      `SELECT id FROM audits WHERE NOT is_archived AND data->>'companyId' = $1 LIMIT 1`,
      [companyId]
    );
    return Boolean(hasAudit);
  }
  const ageMs = Date.now() - new Date(row.ts).getTime();
  return ageMs >= (intervalDays * 24 - SLACK_HOURS) * 3600_000;
}

const ALLOWED_MONITORING_ENGINES: SupportedEngine[] = [
  'gemini',
  'chatgpt',
  'perplexity',
  'copilot',
  'google_aio',
  'google_aimode',
];

export async function runMonitoringForCompany(
  userId: string,
  company: CompanyProfile
): Promise<MonitoringRunSummary> {
  // Enforce unified credit pool before claiming a run slot so exhausted accounts pause cleanly at 0 credits
  const spendCheck = await DataStore.canUserSpend(userId);
  if (!spendCheck.allowed || spendCheck.remaining < 0.05) {
    return { companyId: company.id, userId, score: null, costUsd: 0, skipped: 'quota_exceeded' };
  }

  const runId = `mon_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  // Claim the slot first so overlapping cron invocations cannot double-run the same site.
  await query(`INSERT INTO monitoring_runs (id, user_id, company_id, data) VALUES ($1,$2,$3,$4)`, [
    runId,
    userId,
    company.id,
    JSON.stringify({ status: 'running' }),
  ]);

  try {
    const settings = await DataStore.getSettings();
    const orchestrator = new AIOrchestrator({
      openaiApiKey: settings.openaiApiKey,
      openaiModel: settings.openaiModel,
      geminiApiKey: settings.geminiApiKey,
      geminiModel: settings.geminiModel,
      perplexityApiKey: settings.perplexityApiKey,
      perplexityModel: settings.perplexityModel,
      serpApiKey: settings.serpApiKey,
      dataForSeoApiKey: settings.dataForSeoApiKey,
      useDataForSeo: settings.useDataForSeo,
      customSystemPrompt: settings.customSystemPrompt,
      forceMock: false,
    });

    // 1. Crawl target site (identical to full audit) to feed TechnicalGeoAnalyzer & PromptGenerator
    let crawlResult: CrawlResult | null = null;
    try {
      const { SiteCrawler } = await import('@/lib/engine/crawler');
      const crawler = new SiteCrawler(company.targetUrl, company.locale || 'sl');
      crawlResult = await crawler.crawl({
        useMock: false,
        scrapingApiKey: settings?.scrapingApiKey,
      });
    } catch (crawlErr) {
      console.warn('[Monitoring] Crawler error:', crawlErr);
    }

    if (!crawlResult) {
      crawlResult = {
        url: company.targetUrl,
        success: false,
        pageTitle: company.name,
        headings: [{ tag: 'h1', text: company.name }],
        hasHttps: company.targetUrl.startsWith('https://'),
        wordCount: 500,
        detectedIndustry: company.industry,
      } as unknown as CrawlResult;
    }

    // 2. Generate prompts using the exact same AI / baseline methodology as full audit
    let promptList: { promptText: string; intent: string; priority?: string }[] = [];

    // Step 2a: Check company profile's custom prompts
    if (company.customPrompts && company.customPrompts.length > 0) {
      promptList = company.customPrompts.map((p: any) =>
        typeof p === 'string'
          ? { promptText: p, intent: 'custom', priority: 'high' }
          : { promptText: p.promptText, intent: p.intent || 'custom', priority: 'high' }
      );
    }

    // Step 2b: If company has no custom prompts, look up the latest baseline full audit for this company/domain
    if (promptList.length === 0) {
      try {
        const baseRow = await queryOne<{ data: any }>(
          `SELECT data FROM audits 
            WHERE NOT is_archived 
              AND (company_id = $1 OR data->>'brandName' ILIKE $2 OR data->>'targetUrl' ILIKE $3)
              AND jsonb_array_length(data->'observations') > 0
            ORDER BY ts DESC LIMIT 1`,
          [company.id, company.name || '', company.targetUrl || '']
        );
        if (baseRow?.data?.observations && Array.isArray(baseRow.data.observations)) {
          const seen = new Set<string>();
          for (const obs of baseRow.data.observations) {
            if (obs.promptText && typeof obs.promptText === 'string' && !seen.has(obs.promptText)) {
              seen.add(obs.promptText);
              promptList.push({
                promptText: obs.promptText,
                intent: obs.intent || 'discovery',
                priority: 'high',
              });
            }
          }
          if (promptList.length > 0) {
            console.log(`[Monitoring] Sourced ${promptList.length} authentic prompts from baseline audit for ${company.name}`);
            // Save these prompts to the company profile so it's permanently anchored
            company.customPrompts = promptList;
            await DataStore.saveCompany(company, userId).catch((err) =>
              console.warn('[Monitoring] Failed to persist baseline prompts to company:', err)
            );
          }
        }
      } catch (baseErr) {
        console.warn('[Monitoring] Error finding baseline audit prompts:', baseErr);
      }
    }

    // Step 2c: If still empty, use AI to generate 15 authentic unbranded queries (100% same as full scan preview)
    if (promptList.length === 0) {
      try {
        console.log(`[Monitoring] Generating AI prompts for ${company.name} (${company.targetUrl})...`);
        const aiPayload = await PromptGenerator.generateWithAI({
          brandName: company.name,
          targetUrl: company.targetUrl,
          location: company.location,
          localeCode: company.locale || 'sl',
          responseLanguage: (company.responseLanguage || (company.locale === 'en' ? 'en' : 'sl')) as 'sl' | 'en',
          crawlResult,
          archetypeType: company.auditArchetype === 'trust_reputation' ? 'trust_reputation' : 'raw_discovery',
          promptCount: 15,
        });
        if (aiPayload.prompts && aiPayload.prompts.length > 0) {
          promptList = aiPayload.prompts;
          company.customPrompts = promptList;
          await DataStore.saveCompany(company, userId).catch((err) =>
            console.warn('[Monitoring] Failed to persist AI-generated prompts to company:', err)
          );
        }
      } catch (aiGenErr) {
        console.warn('[Monitoring] AI prompt generation fallback triggered:', aiGenErr);
      }
    }

    // Step 2d: Heuristic fallback (if offline or LLM unavailable)
    if (promptList.length === 0) {
      promptList = PromptGenerator.generate({
        brandName: company.name,
        industry: company.industry,
        location: company.location,
        localeCode: company.locale || 'sl',
        crawlResult,
        archetypeType: company.auditArchetype === 'trust_reputation' ? 'trust_reputation' : 'raw_discovery',
        targetCount: MONITORING_PROMPTS_PER_RUN,
      });
    }

    // Daily Rotation: Rotate across available prompts across runs so different days test different product categories
    let prompts: { promptText: string; intent: string; priority?: string }[] = [];
    try {
      const pastRuns = await queryOne<{ c: string }>(
        `SELECT COUNT(*)::text as c FROM monitoring_runs WHERE company_id = $1 AND data->>'status' = 'done'`,
        [company.id]
      );
      const runIndex = parseInt(pastRuns?.c || '0', 10);
      const count = MONITORING_PROMPTS_PER_RUN;
      if (promptList.length > count) {
        const offset = (runIndex * count) % promptList.length;
        for (let i = 0; i < count; i++) {
          prompts.push(promptList[(offset + i) % promptList.length]);
        }
      }
    } catch {
      // ignore
    }
    if (prompts.length === 0) {
      prompts = promptList.slice(0, MONITORING_PROMPTS_PER_RUN);
    }

    const selected = (company.selectedEngines || []).filter((e) => ALLOWED_MONITORING_ENGINES.includes(e));
    const engines = selected.length > 0 ? selected : MONITORING_ENGINES;

    let costUsd = 0;
    const parser = new ResponseParser(company.name, company.targetUrl, company.locale || 'sl');
    const observations: CitationObservation[] = [];
    const enginesFailed: string[] = [];

    // 3. Query engines concurrently in parallel prompt batches and parse responses via ResponseParser
    const MONITORING_BATCH_SIZE = 3;
    for (let bIdx = 0; bIdx < prompts.length; bIdx += MONITORING_BATCH_SIZE) {
      const promptBatch = prompts.slice(bIdx, bIdx + MONITORING_BATCH_SIZE);
      const results = await Promise.all(
        promptBatch.flatMap((p) =>
          engines.map(async (engine) => {
            try {
              const res = await orchestrator.query(p.promptText, engine, {
                brandName: company.name,
                brandUrl: company.targetUrl,
                responseLanguage: (company.responseLanguage || (company.locale === 'en' ? 'en' : 'sl')) as 'sl' | 'en',
                systemPrompt: settings.customSystemPrompt,
              });
              return { engine, res, prompt: p };
            } catch {
              return { engine, res: null, prompt: p };
            }
          })
        )
      );

      for (const { engine, res, prompt: p } of results) {
        if (res && res.text) {
          const callCost = calculateCallCost(res.engine, res.model, res.tokensIn, res.tokensOut, false, res.searchCallsCount || 0, res.actualCostUsd);
          costUsd += callCost;
          const obs = parser.parse(res, p.intent);
          observations.push(obs);

          void DataStore.recordApiCall({
            engine: res.engine,
            model: res.model,
            status: (res.status === 'missing_key' || res.status === 'api_error') ? 'failed' : 'success',
            errorMessage: res.errorMessage,
            promptText: p.promptText,
            targetDomain: company.domain,
            costUsd: callCost,
            tokensIn: res.tokensIn,
            tokensOut: res.tokensOut,
            latencyMs: res.latencyMs,
            userId: company.userId,
          });
        } else {
          void DataStore.recordApiCall({
            engine: engine.toLowerCase(),
            model: res?.model || 'unknown',
            status: 'failed',
            errorMessage: res?.errorMessage || 'API query failed or returned empty response',
            promptText: p.promptText,
            targetDomain: company.domain,
            userId: company.userId,
          });
        }
        if (!res || res.status === 'missing_key' || res.status === 'api_error') {
          if (!enginesFailed.includes(engine)) enginesFailed.push(engine);
        }
      }

      if (bIdx + MONITORING_BATCH_SIZE < prompts.length) {
        await new Promise((r) => setTimeout(r, 400));
      }
    }

    // 4. Run AI Contextual Judge Batch Evaluation
    const evaluatableObs = observations
      .map((obs, idx) => ({ obs, idx }))
      .filter(({ obs }) => obs.text && obs.text.trim().length > 30);

    if (evaluatableObs.length > 0) {
      try {
        const batchItems = evaluatableObs.map(({ obs, idx }) => ({
          id: idx,
          prompt: obs.promptText,
          text: obs.text,
          engine: obs.engine,
          intent: obs.intent,
        }));

        const batchResult = await AIJudge.evaluateBatch({
          items: batchItems,
          brandName: company.name,
          targetUrl: company.targetUrl,
          archetype: company.auditArchetype === 'trust_reputation' ? 'trust_reputation' : 'raw_discovery',
          chunkSize: 8,
        });

        for (const { obs, idx } of evaluatableObs) {
          const judgeResult = batchResult.results.get(idx);
          if (judgeResult) {
            obs.aiJudgeResult = judgeResult;
            obs.cited = judgeResult.isBrandRecommended;
            obs.position = judgeResult.brandPosition;
            obs.sentiment = judgeResult.sentiment;
            obs.detectionReason = judgeResult.detectionReason;
            if (Array.isArray(judgeResult.competitors) && judgeResult.competitors.length > 0) {
              obs.competitorsFound = judgeResult.competitors;
            }
            if (Array.isArray(judgeResult.citedSources) && judgeResult.citedSources.length > 0) {
              const validSources = judgeResult.citedSources.filter(isExternalWebCitation);
              obs.citedSources = Array.from(new Set([...obs.citedSources.filter(isExternalWebCitation), ...validSources]));
            }
          }
        }

        if (batchResult.totalCostUsd) {
          costUsd += batchResult.totalCostUsd;
        }
      } catch (judgeErr) {
        console.warn('[Monitoring] AI Judge error:', judgeErr);
      }
    }

    // 5. Calculate Final Composite GEO Score using the exact same GEOScorer formula (30% technical + 70% live visibility)
    const geoResult = GEOScorer.calculate({
      targetUrl: company.targetUrl,
      brandName: company.name,
      industry: company.industry,
      location: company.location,
      localeCode: company.locale || 'sl',
      crawlResult,
      observations,
      enginesFailed,
      auditArchetype: company.auditArchetype === 'trust_reputation' ? 'trust_reputation' : 'raw_discovery',
    });

    costUsd = Math.round(costUsd * 10000) / 10000;
    const score = geoResult.geoScore;

    const finalAudit: any = {
      ...geoResult,
      id: runId,
      companyId: company.id,
      companyName: company.name,
      userId,
      timestamp: new Date().toISOString(),
      status: 'done',
      isMonitoring: true,
      scanType: 'monitoring',
      spendTracking: {
        isSimulation: false,
        totalCostUsd: costUsd,
        totalTokensIn: 0,
        totalTokensOut: 0,
        breakdown: [],
      },
    };

    await query(`UPDATE monitoring_runs SET score = $2, cost_usd = $3, data = $4 WHERE id = $1`, [
      runId,
      score,
      costUsd,
      JSON.stringify(finalAudit),
    ]);

    // Generate and persist full audit to audits store
    try {
      await DataStore.saveAudit(finalAudit, userId);
    } catch (auditSaveErr) {
      console.error('[Monitoring] Failed to persist audit to audits store:', auditSaveErr);
    }

    // Deduct real monitoring API cost from the user's unified credit pool (monthly first, then bonus)
    if (costUsd > 0) {
      await DataStore.recordUserSpend(userId, costUsd, 'monitoring', {
        companyId: company.id,
        runId,
      });
    }

    // Update company last monitoring stats
    try {
      const freshCompany = await DataStore.getCompanyById(company.id, userId);
      if (freshCompany) {
        freshCompany.lastMonitoringAt = new Date().toISOString();
        freshCompany.lastMonitoringScore = score === null ? undefined : score;
        await DataStore.saveCompany(freshCompany, userId);
      }
    } catch {
      // ignore
    }

    return { companyId: company.id, userId, score, costUsd };
  } catch (err: any) {
    await query(`UPDATE monitoring_runs SET data = $2 WHERE id = $1`, [
      runId,
      JSON.stringify({ status: 'error', error: String(err?.message || err) }),
    ]).catch(() => {});
    return { companyId: company.id, userId, score: null, costUsd: 0, skipped: 'error' };
  }
}

/**
 * Runs every due site of every paying user. `maxRuns` bounds one invocation so a cron call
 * stays short; the next invocation picks up the remaining due sites.
 */
export async function runDueMonitoring(maxRuns = 10): Promise<MonitoringRunSummary[]> {
  const users = await query<{ id: string; plan: string; max_sites: number }>(
    `SELECT id, plan, max_sites FROM users
      WHERE role <> 'admin' AND status = 'active' AND subscription_status IN ('active','trialing')`
  );

  const results: MonitoringRunSummary[] = [];
  for (const u of users) {
    if (results.length >= maxRuns) break;
    const spendCheck = await DataStore.canUserSpend(u.id);
    if (!spendCheck.allowed || spendCheck.remaining < 0.05) continue;
    const limits = getPlanLimits(u.plan);
    const companies = (await DataStore.getCompanies(u.id))
      .filter((c) => !c.isDefault && c.userId === u.id && !c.isMock && c.isMonitoringEnabled === true)
      .slice(0, u.max_sites || limits.maxSites);

    for (const company of companies) {
      if (results.length >= maxRuns) break;
      if (!(await isDue(company.id, limits.monitoringIntervalDays))) continue;
      results.push(await runMonitoringForCompany(u.id, company));
    }
  }
  return results;
}

export async function getMonitoringHistory(companyId: string, limit = 30) {
  const rows = await query(
    `SELECT id, ts, score, cost_usd, data FROM monitoring_runs
      WHERE company_id = $1 AND (data->>'status' = 'done' OR data->>'geoScore' IS NOT NULL) ORDER BY ts DESC LIMIT $2`,
    [companyId, limit]
  );
  return rows.map((r: any) => ({
    id: r.id,
    ts: r.ts,
    score: r.score === null ? null : Number(r.score),
    ...(typeof r.data === 'object' && r.data !== null ? r.data : {}),
  }));
}

