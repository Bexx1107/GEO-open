import { NextRequest, NextResponse } from 'next/server';
import { AIOrchestrator } from '@/lib/engine/orchestrator';
import { ResponseParser } from '@/lib/engine/parser';
import { AIJudge } from '@/lib/engine/ai-judge';
import { GEOScorer } from '@/lib/engine/scorer';
import { DataStore } from '@/lib/db/store';
import { calculateCallCost } from '@/lib/engine/pricing';
import { SupportedEngine, GEOScoreResult } from '@/lib/types';

import { getSessionUser } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Zahtevana je prijava' }, { status: 401 });
    }
    const body = await req.json();
    const {
      auditId,
      engine,
      promptText,
      intent = 'commercial',
      targetUrl,
      brandName,
      isMock = false,
      systemPrompt,
      archetype,
    } = body;

    if (user.role !== 'admin' && (engine === 'claude' || engine === 'ollama')) {
      return NextResponse.json({ error: 'Dostop do tega modela ni dovoljen v vašem paketu.' }, { status: 403 });
    }

    if (!engine || !promptText || !brandName || !targetUrl) {
      return NextResponse.json(
        { error: 'engine, promptText, brandName, and targetUrl are required' },
        { status: 400 }
      );
    }

    // Determine if this is a free retry for a previously failed query (API error, missing key, empty text)
    let isFreeRetry = false;
    let existingAudit: GEOScoreResult | null = null;
    if (auditId) {
      existingAudit = await DataStore.getAudit(auditId, user.id);
      if (existingAudit) {
        const targetObs = (existingAudit.observations || []).find(
          (o) => o.engine === engine && o.promptText === promptText
        );
        if (
          targetObs &&
          (targetObs.status === 'api_error' ||
            targetObs.status === 'missing_key' ||
            targetObs.status === 'empty' ||
            !targetObs.text ||
            !targetObs.text.trim())
        ) {
          isFreeRetry = true;
        }
      }
    }

    // Only enforce spend limit if this is a paid retry (not a free retry on a failed query)
    if (!isFreeRetry) {
      const spendCheck = await DataStore.canUserSpend(user.id);
      if (!spendCheck.allowed) {
        return NextResponse.json(
          { error: 'QUOTA_EXCEEDED', message: 'Porabili ste vse kredite. Dokupite kredite ali počakajte na obnovo paketa.' },
          { status: 402 }
        );
      }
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
      customSystemPrompt: systemPrompt || savedSettings.customSystemPrompt,
      forceMock: isMock,
    });

    // 1. Query the single engine
    const aiRes = await orchestrator.query(promptText, engine as SupportedEngine, {
      brandName,
      brandUrl: targetUrl,
      systemPrompt: systemPrompt || savedSettings.customSystemPrompt,
    });

    // Record API call telemetry for admin observability
    const isCallFailed = aiRes.status === 'api_error' || aiRes.status === 'missing_key' || !aiRes.text?.trim();
    void DataStore.recordApiCall({
      engine,
      model: aiRes.model,
      status: isCallFailed ? 'failed' : 'success',
      errorMessage: isCallFailed
        ? aiRes.errorMessage || (aiRes.status === 'missing_key' ? 'Manjkajoč API ključ' : `API napaka ponudnika (HTTP ${aiRes.httpStatus || 500})`)
        : undefined,
      promptText,
      targetDomain: targetUrl ? (() => { try { return new URL(targetUrl.startsWith('http') ? targetUrl : `https://${targetUrl}`).hostname; } catch { return targetUrl; } })() : undefined,
      costUsd: calculateCallCost(aiRes.engine, aiRes.model, aiRes.tokensIn, aiRes.tokensOut, isMock, aiRes.searchCallsCount || 0, aiRes.actualCostUsd),
      tokensIn: aiRes.tokensIn || 0,
      tokensOut: aiRes.tokensOut || 0,
      latencyMs: aiRes.latencyMs || 0,
      auditId,
      userId: user.id,
    });

    // 2. Parse response
    const parser = new ResponseParser(brandName, targetUrl, 'sl');
    const updatedObs = parser.parse(aiRes, intent);

    // 3. Automatically run the AI Judge on the fresh response (skip organic SERP fallbacks)
    if (!updatedObs.isOrganicFallback && updatedObs.text?.trim()) {
    try {
      const judgeRes = await AIJudge.evaluate({
        prompt: promptText,
        text: updatedObs.text,
        brandName,
        targetUrl,
        engine: engine as SupportedEngine,
        intent,
        archetype,
      });
      if (judgeRes) {
        updatedObs.aiJudgeResult = judgeRes;
        updatedObs.isBrandMentioned = judgeRes.isBrandMentioned;
        updatedObs.cited = judgeRes.isBrandRecommended;
        if (judgeRes.brandPosition && judgeRes.brandPosition > 0) {
          updatedObs.position = judgeRes.brandPosition;
        }
        if (judgeRes.competitors) {
          updatedObs.competitorsFound = judgeRes.competitors.map((c) => ({
            name: c.name,
            position: c.position || 0,
            domain: c.domain,
          }));
        }
      }
    } catch (judgeErr) {
      console.error('AI Judge evaluation failed in retry-query:', judgeErr);
    }
    }

    // 4. Update and recalculate full audit if auditId exists in store
    let recalculatedAudit: GEOScoreResult | null = null;
    if (auditId) {
      const existingAudit = await DataStore.getAudit(auditId, user.id);
      if (existingAudit) {
        let replaced = false;
        const newObservations = (existingAudit.observations || []).map((o) => {
          if (!replaced && o.engine === engine && o.promptText === promptText) {
            replaced = true;
            return updatedObs;
          }
          return o;
        });

        if (!replaced) {
          newObservations.push(updatedObs);
        }

        // Recalculate remaining failed engines dynamically
        const stillFailedEngines = Array.from(
          new Set(
            newObservations
              .filter((o) => o.status === 'api_error' || o.status === 'missing_key' || !o.text || !o.text.trim())
              .map((o) => o.engine)
          )
        );

        // Recalculate audit metrics
        const baseRecalc = GEOScorer.calculate({
          targetUrl: existingAudit.targetUrl,
          brandName: existingAudit.brandName,
          industry: existingAudit.industry,
          location: existingAudit.location,
          localeCode: existingAudit.locale || 'sl',
          crawlResult: existingAudit.crawlResult,
          observations: newObservations,
          enginesFailed: stillFailedEngines,
        });

        // Add call cost to spending tracking (0 if this is a free retry of a failed query)
        const rawCallCost = calculateCallCost(aiRes.engine, aiRes.model, aiRes.tokensIn, aiRes.tokensOut, isMock, aiRes.searchCallsCount || 0, aiRes.actualCostUsd);
        const chargedCost = isFreeRetry ? 0 : rawCallCost;
        const existingSpend = existingAudit.spendTracking || {
          totalTokensIn: 0,
          totalTokensOut: 0,
          totalCostUsd: 0,
          isSimulation: isMock,
          breakdown: [],
        };

        const existingBreakdown = [...(existingSpend.breakdown || [])];
        const engineIdx = existingBreakdown.findIndex((b) => b.engine === engine);
        if (engineIdx >= 0) {
          existingBreakdown[engineIdx] = {
            ...existingBreakdown[engineIdx],
            queriesCount: existingBreakdown[engineIdx].queriesCount + 1,
            tokensIn: existingBreakdown[engineIdx].tokensIn + aiRes.tokensIn,
            tokensOut: existingBreakdown[engineIdx].tokensOut + aiRes.tokensOut,
            costUsd: existingBreakdown[engineIdx].costUsd + chargedCost,
          };
        } else {
          existingBreakdown.push({
            engine: engine as SupportedEngine,
            model: aiRes.model,
            queriesCount: 1,
            tokensIn: aiRes.tokensIn,
            tokensOut: aiRes.tokensOut,
            costUsd: chargedCost,
          });
        }

        const updatedSpend = {
          isSimulation: existingSpend.isSimulation,
          totalTokensIn: existingSpend.totalTokensIn + aiRes.tokensIn,
          totalTokensOut: existingSpend.totalTokensOut + aiRes.tokensOut,
          totalCostUsd: existingSpend.totalCostUsd + chargedCost,
          breakdown: existingBreakdown,
        };

        recalculatedAudit = {
          ...baseRecalc,
          id: existingAudit.id,
          timestamp: existingAudit.timestamp,
          crawlResult: existingAudit.crawlResult,
          spendTracking: updatedSpend,
        };

        await DataStore.saveAudit(recalculatedAudit, user.id);
        if (chargedCost > 0) {
          await DataStore.recordUserSpend(user.id, chargedCost, 'retry_query', { auditId, engine, promptText });
        }
      }
    }

    return NextResponse.json({
      success: true,
      isFreeRetry,
      updatedObservation: updatedObs,
      updatedAudit: recalculatedAudit,
    });
  } catch (err: any) {
    console.error('Failed to retry query:', err);
    return NextResponse.json({ error: 'Retry query failed' }, { status: 500 });
  }
}
