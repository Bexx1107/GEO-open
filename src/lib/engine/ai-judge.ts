import { SupportedEngine, AIJudgeResult, RAW_GEO_JUDGE_PROMPT, TRUST_JUDGE_PROMPT } from '../types';
import { DataStore } from '../db/store';
import { calculateCallCost } from './pricing';
import { isExternalWebCitation } from '../analytics/aggregate';
import { extractProviderPositionFromText, matchesBrandText } from './position-extractor';

export type { AIJudgeResult };
export { RAW_GEO_JUDGE_PROMPT, TRUST_JUDGE_PROMPT };

export class AIJudge {
  static async evaluate({
    prompt,
    text,
    brandName,
    targetUrl,
    engine,
    intent,
    archetype,
  }: {
    prompt: string;
    text: string;
    brandName: string;
    targetUrl: string;
    engine: SupportedEngine;
    intent?: string;
    archetype?: 'raw_discovery' | 'trust_reputation';
  }): Promise<AIJudgeResult> {
    const settings = await DataStore.getSettings();
    const cleanDomain = targetUrl
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .replace(/\/.*$/, '');

    const customPrompt = settings.judgeSystemPrompt?.trim();
    const defaultPrompt = archetype === 'trust_reputation' ? TRUST_JUDGE_PROMPT : RAW_GEO_JUDGE_PROMPT;
    const basePrompt = customPrompt || defaultPrompt;
    const systemPrompt = basePrompt
      .replace(/\{brandName\}/g, brandName)
      .replace(/\{cleanDomain\}/g, cleanDomain);

    const userContent = `Target brand to evaluate: "${brandName}" (${cleanDomain})
Query Intent: "${intent || 'general'}"
Evaluation Mode: "${archetype === 'trust_reputation' ? 'trust_reputation' : 'raw_discovery'}"
User query asked to AI:
"${prompt}"

AI response text to analyze:
"""
${text}
"""`;

    const preferredEngine = settings.judgeEngine || 'openai';
    const needsReasoningNone = (m: string) => /gpt-6|gpt-5|luna|astra|sol|terra/i.test(m);

    // Helper: Call OpenAI
    const callOpenAI = async (model: string) => {
      if (!settings.openaiApiKey) return null;
      let res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${settings.openaiApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userContent },
          ],
          response_format: { type: 'json_object' },
          ...(needsReasoningNone(model) ? { reasoning_effort: 'none' } : {}),
          temperature: 0.1,
          max_completion_tokens: 600,
        }),
        signal: AbortSignal.timeout(12000),
      });

      if (!res.ok) {
        // Fallback max_tokens for older models
        res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${settings.openaiApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'gpt-6-luna',
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userContent },
            ],
            response_format: { type: 'json_object' },
            temperature: 0.1,
            max_tokens: 600,
          }),
          signal: AbortSignal.timeout(12000),
        });
      }

      if (res.ok) {
        const data = await res.json();
        const parsed = JSON.parse(data.choices?.[0]?.message?.content || '{}');
        const effectiveModel = data.model || model;
        const tokensIn = data.usage?.prompt_tokens || 450;
        const tokensOut = data.usage?.completion_tokens || 180;
        const costUsd = calculateCallCost('chatgpt', effectiveModel, tokensIn, tokensOut, false);
        const result = this.sanitizeJudgeResult(parsed, effectiveModel, brandName, text, cleanDomain, prompt, archetype);
        result.tokensIn = tokensIn;
        result.tokensOut = tokensOut;
        result.costUsd = costUsd;
        void DataStore.recordApiCall({
          engine: 'chatgpt',
          model: effectiveModel,
          status: 'success',
          promptText: `AI Judge: ${prompt.substring(0, 100)}`,
          targetDomain: targetUrl ? (() => { try { return new URL(targetUrl.startsWith('http') ? targetUrl : `https://${targetUrl}`).hostname; } catch { return targetUrl; } })() : undefined,
          costUsd,
          tokensIn,
          tokensOut,
        });
        return result;
      }
      return null;
    };

    // Helper: Call Gemini
    const callGemini = async (model: string) => {
      if (!settings.geminiApiKey) return null;
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${settings.geminiApiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${userContent}` }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
          }),
          signal: AbortSignal.timeout(10000),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (raw) {
          const parsed = JSON.parse(raw);
          const tokensIn = data.usageMetadata?.promptTokenCount || 450;
          const tokensOut = ((data.usageMetadata?.candidatesTokenCount || 0) + (data.usageMetadata?.thoughtsTokenCount || 0)) || 180;
          const costUsd = calculateCallCost('gemini', model, tokensIn, tokensOut, false);
          const result = this.sanitizeJudgeResult(parsed, model, brandName, text, cleanDomain, prompt, archetype);
          result.tokensIn = tokensIn;
          result.tokensOut = tokensOut;
          result.costUsd = costUsd;
          void DataStore.recordApiCall({
            engine: 'gemini',
            model,
            status: 'success',
            promptText: `AI Judge: ${prompt.substring(0, 100)}`,
            targetDomain: targetUrl ? (() => { try { return new URL(targetUrl.startsWith('http') ? targetUrl : `https://${targetUrl}`).hostname; } catch { return targetUrl; } })() : undefined,
            costUsd,
            tokensIn,
            tokensOut,
          });
          return result;
        }
      }
      return null;
    };

    // Helper: Call Claude
    const callClaude = async (model: string) => {
      if (!settings.anthropicApiKey) return null;
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': settings.anthropicApiKey,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          system: systemPrompt,
          messages: [{ role: 'user', content: userContent }],
          max_tokens: 600,
          temperature: 0.1,
        }),
        signal: AbortSignal.timeout(12000),
      });

      if (res.ok) {
        const data = await res.json();
        const raw = data.content?.[0]?.text || '{}';
        const jsonMatch = raw.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          const effectiveModel = data.model || model;
          const tokensIn = data.usage?.input_tokens || 450;
          const tokensOut = data.usage?.output_tokens || 180;
          const costUsd = calculateCallCost('claude', effectiveModel, tokensIn, tokensOut, false);
          const result = this.sanitizeJudgeResult(parsed, effectiveModel, brandName, text, cleanDomain, prompt, archetype);
          result.tokensIn = tokensIn;
          result.tokensOut = tokensOut;
          result.costUsd = costUsd;
          void DataStore.recordApiCall({
            engine: 'claude',
            model: effectiveModel,
            status: 'success',
            promptText: `AI Judge: ${prompt.substring(0, 100)}`,
            targetDomain: targetUrl ? (() => { try { return new URL(targetUrl.startsWith('http') ? targetUrl : `https://${targetUrl}`).hostname; } catch { return targetUrl; } })() : undefined,
            costUsd,
            tokensIn,
            tokensOut,
          });
          return result;
        }
      }
      return null;
    };

    // Helper: Call Ollama
    const callOllama = async (model: string) => {
      const baseUrl = settings.ollamaBaseUrl || 'http://localhost:11434';
      const res = await fetch(`${baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          prompt: `${systemPrompt}\n\n${userContent}\n\nReturn JSON object:`,
          stream: false,
          format: 'json',
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.response) {
          const parsed = JSON.parse(data.response);
          const tokensIn = data.prompt_eval_count || 0;
          const tokensOut = data.eval_count || 0;
          const result = this.sanitizeJudgeResult(parsed, `ollama:${model}`, brandName, text, cleanDomain, prompt, archetype);
          result.tokensIn = tokensIn;
          result.tokensOut = tokensOut;
          result.costUsd = 0;
          return result;
        }
      }
      return null;
    };

    const withRetry = async <T>(fn: () => Promise<T | null>, maxRetries = 3): Promise<T | null> => {
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          const res = await fn();
          if (res) return res;
          if (attempt < maxRetries) {
            await new Promise((r) => setTimeout(r, attempt * 800));
          }
        } catch {
          if (attempt < maxRetries) {
            await new Promise((r) => setTimeout(r, attempt * 800));
          }
        }
      }
      return null;
    };

    // 1. If user explicitly chose an engine, try that first (with up to 3 retries)!
    if (preferredEngine === 'openai') {
      const rawModel = settings.judgeModel?.trim();
      const model = rawModel && !rawModel.startsWith('gemini-') && !rawModel.startsWith('claude-')
        ? rawModel
        : (settings.openaiModel || 'gpt-6-luna');
      try {
        const result = await withRetry(() => callOpenAI(model), 3);
        if (result) return result;
      } catch { /* fallback */ }
    } else if (preferredEngine === 'gemini') {
      const model = settings.judgeModel?.startsWith('gemini-') ? settings.judgeModel : 'gemini-3.1-flash-lite';
      try {
        const result = await withRetry(() => callGemini(model), 3);
        if (result) return result;
      } catch { /* fallback */ }
    } else if (preferredEngine === 'claude') {
      const model = settings.judgeModel || settings.anthropicModel || 'claude-fable-5-1';
      try {
        const result = await withRetry(() => callClaude(model), 3);
        if (result) return result;
      } catch { /* fallback */ }
    } else if (preferredEngine === 'ollama') {
      const model = settings.judgeModel || settings.ollamaModel || 'ornith-1.5:9b';
      try {
        const result = await withRetry(() => callOllama(model), 3);
        if (result) return result;
      } catch { /* fallback */ }
    }

    // 2. Auto / Priority Fallback (OpenAI gpt-6-luna -> Gemini -> Claude -> Ollama)
    if (settings.openaiApiKey) {
      try {
        const model = settings.openaiModel || 'gpt-6-luna';
        const result = await withRetry(() => callOpenAI(model), 3);
        if (result) return result;
      } catch { /* fallback */ }
    }

    if (settings.geminiApiKey) {
      try {
        const model = settings.judgeModel?.startsWith('gemini-') ? settings.judgeModel : 'gemini-3.1-flash-lite';
        const result = await withRetry(() => callGemini(model), 3);
        if (result) return result;
      } catch { /* fallback */ }
    }

    if (settings.anthropicApiKey) {
      try {
        const model = settings.anthropicModel || 'claude-fable-5-1';
        const result = await withRetry(() => callClaude(model), 3);
        if (result) return result;
      } catch { /* fallback */ }
    }

    if (settings.ollamaBaseUrl) {
      try {
        const model = settings.ollamaModel || 'ornith-1.5:9b';
        const result = await withRetry(() => callOllama(model), 3);
        if (result) return result;
      } catch { /* fallback */ }
    }

    // 3. Smart Rule-based Fallback Judge
    return this.fallbackHeuristicJudge(text, brandName, cleanDomain, archetype);
  }

  /**
   * High-efficiency Batch Evaluator.
   * Groups multiple responses into batch calls to the configured judge model (GPT-6 Luna / Gemini),
   * cutting total judge cost and latency by 90%+.
   */
  static async evaluateBatch({
    items,
    brandName,
    targetUrl,
    archetype,
    chunkSize = 5,
  }: {
    items: {
      id: string | number;
      prompt: string;
      text: string;
      engine: SupportedEngine;
      intent?: string;
    }[];
    brandName: string;
    targetUrl: string;
    archetype?: 'raw_discovery' | 'trust_reputation';
    chunkSize?: number;
  }): Promise<{
    results: Map<string | number, AIJudgeResult>;
    totalTokensIn: number;
    totalTokensOut: number;
    totalCostUsd: number;
    judgeModelUsed: string;
  }> {
    const results = new Map<string | number, AIJudgeResult>();
    if (!items || items.length === 0) {
      return { results, totalTokensIn: 0, totalTokensOut: 0, totalCostUsd: 0, judgeModelUsed: 'none' };
    }

    const settings = await DataStore.getSettings();
    const cleanDomain = targetUrl
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .replace(/\/.*$/, '');

    const preferredEngine = settings.judgeEngine || 'openai';
    const rawJudgeModel = settings.judgeModel?.trim();
    const effectiveGeminiModel = rawJudgeModel?.startsWith('gemini-') ? rawJudgeModel : 'gemini-3.1-flash-lite';
    const effectiveOpenAIModel =
      rawJudgeModel && !rawJudgeModel.startsWith('gemini-') && !rawJudgeModel.startsWith('claude-')
        ? rawJudgeModel
        : (settings.openaiModel || 'gpt-6-luna');
    const needsReasoningNone = (m: string) => /gpt-6|gpt-5|luna|astra|sol|terra/i.test(m);

    let totalTokensIn = 0;
    let totalTokensOut = 0;
    let totalCostUsd = 0;
    let judgeModelUsed = preferredEngine === 'openai' ? effectiveOpenAIModel : effectiveGeminiModel;

    // Split items into chunks
    const chunks: typeof items[] = [];
    for (let i = 0; i < items.length; i += chunkSize) {
      chunks.push(items.slice(i, i + chunkSize));
    }

    const processChunk = async (chunk: typeof items) => {
      const defaultPrompt = archetype === 'trust_reputation' ? TRUST_JUDGE_PROMPT : RAW_GEO_JUDGE_PROMPT;
      const customPrompt = settings.judgeSystemPrompt?.trim();
      const basePrompt = customPrompt || defaultPrompt;

      const baseRules = basePrompt
        .replace(/\{brandName\}/g, brandName)
        .replace(/\{cleanDomain\}/g, cleanDomain);

      const systemPrompt = `You are an expert AI GEO Auditor evaluating multiple AI search responses for the brand "${brandName}" (${cleanDomain}).
Evaluation Mode: "${archetype === 'trust_reputation' ? 'trust_reputation' : 'raw_discovery'}".

CORE EVALUATION RULES:
${baseRules}

BATCH ITEM OUTPUT CONTRACT:
For EACH response item provided by the user, return:
1. "id": the exact matching item ID (string or number).
2. "isBrandMentioned" (boolean): true whenever "${brandName}" (or "${cleanDomain}") appears in the AI response as a real named market entity (even neutrally in a bullet list or comparison table); false ONLY when absent, echoed from the user prompt, or when the AI says it has no info on the brand.
3. "isBrandRecommended" (boolean): whether "${brandName}" is recommended or organically included as a viable/relevant provider option in the answer. On UNBRANDED discovery/comparative queries (where "${brandName}" is not in the query), including "${brandName}" in a provider list, bulleted overview, or comparison table counts as "isBrandRecommended": true unless the AI criticizes/excludes it or states lack of data. Only set "isBrandRecommended": false on a neutral balanced comparison when the user prompt ITSELF asked to compare "${brandName}" directly.
4. "brandPosition" (number | null): 1-based OVERALL ranking position when the AI presents "${brandName}" inside a numbered ranking list, ordered bulleted provider list (* **Brand:** ...), or comparison table (| **Brand** | ... |), otherwise null for unranked narrative prose.
   - MULTI-SECTION LISTS: Count cumulatively across provider subsections (e.g. if 4 foreign providers are listed before "${brandName}" in section 2, "${brandName}" is 5).
   - CHECKLIST GUARD: NEVER derive position from generic buying-advice/criteria tips (e.g. "1. Stroški", "2. Regulacija", "3. Podpora", "1. Cena") even if a brand is parenthetically mentioned there!
   - CONSISTENT RANKING & REASON: If "${brandName}" appears in an ordered comparison table or provider list, assign its exact 1-based "brandPosition" and never write in "detectionReason" that it wasn't ranked. Never leave #1 blank if "${brandName}" is first.
5. "sentiment" ("positive" | "neutral" | "negative" | "not_mentioned"): overall tone regarding "${brandName}".
6. "isSourceCitation" (boolean): true if "${cleanDomain}" is explicitly cited as a URL/link/source.
7. "citationType" ("absorbed" | "mentioned" | null): "absorbed" if the AI describes "${brandName}" in depth, "mentioned" if only briefly listed, or null if not recommended.
8. "detectionReason" (string): short 1-sentence explanation in Slovenian of why it was or wasn't recommended.
9. "competitors" (array of { "name": string, "position"?: number }): ONLY actual named competing companies, agencies, banks, brokers, or brands (e.g. "Creatim", "Madwise", "Optiweb", "NLB"). NEVER include generic categories, section headings, fee types, taxes, thresholds, or buying-advice concepts (e.g. "Minimalni zneski", "Običajni pragovi", "Upravljavska provizija", "DDV", "Regionalne razvojne agencije (RRA)", "Stroški").
10. "citedSources" (array of string): external web URLs/links cited in the response text.

Return a valid JSON object with the property "evaluations" containing an array of evaluation objects for EVERY single item ID provided:
{
  "evaluations": [
    {
      "id": "<matching item id>",
      "isBrandMentioned": true,
      "isBrandRecommended": true,
      "brandPosition": 1,
      "sentiment": "positive",
      "isSourceCitation": false,
      "citationType": "absorbed",
      "detectionReason": "...",
      "competitors": [{"name": "CompetitorA", "position": 2}],
      "citedSources": ["https://..."]
    }
  ]
}`;

      const formatJudgeText = (rawText: string) =>
        rawText
          .replace(/!\[([^\]]*)\]\(https?:\/\/[^)]+\)/g, (_, alt) => (alt ? `[Slika: ${alt}]` : ''))
          .replace(/(\d+)\\([.)])/g, '$1$2')
          .slice(0, 14000);

      const userContent = `Target brand to evaluate: "${brandName}" (${cleanDomain})
Evaluate the following ${chunk.length} AI responses:

${chunk.map((item) => `--- BEGIN ITEM [ID: ${item.id}] ---
Query asked: "${item.prompt}"
Engine: "${item.engine}"
AI response text:
"""
${formatJudgeText(item.text)}
"""
--- END ITEM [ID: ${item.id}] ---`).join('\n\n')}`;

      // Helper: Call Gemini Batch
      const callGeminiBatch = async (): Promise<{ evaluations: any[]; tokensIn: number; tokensOut: number; costUsd: number } | null> => {
        if (!settings.geminiApiKey) return null;
        try {
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${effectiveGeminiModel}:generateContent?key=${settings.geminiApiKey}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${userContent}` }] }],
                generationConfig: { responseMimeType: 'application/json', temperature: 0.1, maxOutputTokens: 8192 },
              }),
              signal: AbortSignal.timeout(30000),
            }
          );
          if (!res.ok) return null;
          const data = await res.json();
          const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (!raw) return null;
          const parsed = JSON.parse(raw);
          const evals = Array.isArray(parsed?.evaluations) ? parsed.evaluations : Array.isArray(parsed) ? parsed : [];
          const tIn = data.usageMetadata?.promptTokenCount || 0;
          const tOut = (data.usageMetadata?.candidatesTokenCount || 0) + (data.usageMetadata?.thoughtsTokenCount || 0);
          const cost = calculateCallCost('gemini', effectiveGeminiModel, tIn, tOut, false);
          void DataStore.recordApiCall({
            engine: 'gemini',
            model: effectiveGeminiModel,
            status: 'success',
            promptText: `AI Judge Batch (${items.length} items)`,
            costUsd: cost,
            tokensIn: tIn,
            tokensOut: tOut,
          });
          return { evaluations: evals, tokensIn: tIn, tokensOut: tOut, costUsd: cost };
        } catch {
          return null;
        }
      };

      // Helper: Call OpenAI Batch
      const callOpenAIBatch = async (): Promise<{ evaluations: any[]; tokensIn: number; tokensOut: number; costUsd: number } | null> => {
        if (!settings.openaiApiKey) return null;
        try {
          const res = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${settings.openaiApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: effectiveOpenAIModel,
              messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userContent },
              ],
              response_format: { type: 'json_object' },
              ...(needsReasoningNone(effectiveOpenAIModel) ? { reasoning_effort: 'none' } : {}),
              temperature: 0.1,
              max_completion_tokens: 6000,
            }),
            signal: AbortSignal.timeout(30000),
          });
          if (!res.ok) return null;
          const data = await res.json();
          const parsed = JSON.parse(data.choices?.[0]?.message?.content || '{}');
          const evals = Array.isArray(parsed?.evaluations) ? parsed.evaluations : Array.isArray(parsed) ? parsed : [];
          const tIn = data.usage?.prompt_tokens || 0;
          const tOut = data.usage?.completion_tokens || 0;
          const cost = calculateCallCost('chatgpt', effectiveOpenAIModel, tIn, tOut, false);
          void DataStore.recordApiCall({
            engine: 'chatgpt',
            model: effectiveOpenAIModel,
            status: 'success',
            promptText: `AI Judge Batch (${items.length} items)`,
            costUsd: cost,
            tokensIn: tIn,
            tokensOut: tOut,
          });
          return { evaluations: evals, tokensIn: tIn, tokensOut: tOut, costUsd: cost };
        } catch {
          return null;
        }
      };

      let batchResponse: { evaluations: any[]; tokensIn: number; tokensOut: number; costUsd: number } | null = null;
      let modelUsed = effectiveGeminiModel;

      if (preferredEngine === 'openai' && settings.openaiApiKey) {
        batchResponse = await callOpenAIBatch();
        modelUsed = effectiveOpenAIModel;
        if (!batchResponse && settings.geminiApiKey) {
          batchResponse = await callGeminiBatch();
          modelUsed = effectiveGeminiModel;
        }
      } else if (settings.geminiApiKey) {
        batchResponse = await callGeminiBatch();
        modelUsed = effectiveGeminiModel;
        if (!batchResponse && settings.openaiApiKey) {
          batchResponse = await callOpenAIBatch();
          modelUsed = effectiveOpenAIModel;
        }
      } else if (settings.openaiApiKey) {
        batchResponse = await callOpenAIBatch();
        modelUsed = effectiveOpenAIModel;
      }

      if (batchResponse) {
        totalTokensIn += batchResponse.tokensIn;
        totalTokensOut += batchResponse.tokensOut;
        totalCostUsd += batchResponse.costUsd;
        judgeModelUsed = modelUsed;

        const evalsMap = new Map<string, any>();
        for (const ev of batchResponse.evaluations) {
          if (ev && ev.id !== undefined) {
            evalsMap.set(String(ev.id), ev);
          }
        }

        for (const item of chunk) {
          const matched = evalsMap.get(String(item.id));
          if (matched) {
            const sanitized = AIJudge.sanitizeJudgeResult(matched, modelUsed, brandName, item.text, cleanDomain, item.prompt, archetype);
            sanitized.tokensIn = Math.round(batchResponse.tokensIn / chunk.length);
            sanitized.tokensOut = Math.round(batchResponse.tokensOut / chunk.length);
            sanitized.costUsd = Math.round((batchResponse.costUsd / chunk.length) * 100000) / 100000;
            results.set(item.id, sanitized);
          } else {
            results.set(item.id, AIJudge.fallbackHeuristicJudge(item.text, brandName, cleanDomain, archetype));
          }
        }
      } else {
        for (const item of chunk) {
          results.set(item.id, AIJudge.fallbackHeuristicJudge(item.text, brandName, cleanDomain, archetype));
        }
      }
    };

    // Run chunk evaluations (concurrency 2 to respect provider rate limits)
    for (let c = 0; c < chunks.length; c += 2) {
      const pair = chunks.slice(c, c + 2);
      await Promise.all(pair.map((ch) => processChunk(ch)));
    }

    return {
      results,
      totalTokensIn,
      totalTokensOut,
      totalCostUsd: Math.round(totalCostUsd * 10000) / 10000,
      judgeModelUsed,
    };
  }

  private static sanitizeJudgeResult(
    data: any,
    modelUsed: string,
    brandName: string,
    text?: string,
    cleanDomain: string = '',
    prompt: string = '',
    archetype: 'raw_discovery' | 'trust_reputation' = 'raw_discovery'
  ): AIJudgeResult {
    const invalidCompetitorTokens = [
      'viri', 'vir', 'podatki', 'pregled', 'zaključek', 'uvod', 'povezave',
      'reference', 'opombe', 'sources', 'data sources', 'primerjava',
      'cena', 'cene', 'hitrost', 'hitrost razvoja', 'lastništvo', 'lastništvo kode',
      'podpora', 'podpora po zagonu', 'kakovost', 'zanesljivost', 'storitve',
      'garancija', 'vzdrževanje', 'varnost', 'prednosti', 'slabosti', 'kriterij',
      'kriteriji', 'roki', 'proračun', 'stroški', 'price', 'pricing', 'cost',
      'speed', 'quality', 'support', 'code ownership', 'ponudba', 'ocene', 'mnenja',
      'ddv', 'vat', 'inr', 'etf', 'etf-i', 'dzu', 'atvp', 'kdd', 'mifid',
      'minimalni zneski', 'običajni pragovi', 'nižji pragovi', 'posebni primeri',
      'struktura stroškov', 'upravljavska provizija', 'performančna provizija',
      'transakcijski stroški', 'banke in borznoposredniške hiše',
      'naložbena življenjska zavarovanja', 'družbe za upravljanje',
      'borznoposredniške hiše', 'borznoposredniške družbe', 'digitalne banke',
      'vzajemni skladi', 'krovni skladi', 'alternativni skladi', 'online brokerji'
    ];

    const nonCompanyTopicRe =
      /^(?:minimaln[iea]|običajn[iea]|nižj[iea]|višj[iea]|posebn[iea]|struktur[ae]|upravljavsk[ae]|performančn[ae]|transakcijsk[iea]|vstopn[iea]|izstopn[iea]|skrbnišk[iea]|administrativn[iea]|naložben[iea]|davčn[iea]|glavn[iea]|ostal[iea]|splošn[iea]|ključn[iea]|povprečn[iea])\s+(?:znesk|pragov|primer|strošk|provizij|življenjsk|sklad|naložb|vplačil|dejavnik)/i;

    const cleanCompetitors = (Array.isArray(data.competitors) ? data.competitors : [])
      .map((c: any) => {
        const p = typeof c.position === 'number' && c.position > 0 ? c.position : null;
        return {
          name: String(c.name || '').trim(),
          position: p,
          domain: c.domain ? String(c.domain).trim() : undefined,
        };
      })
      .filter((c: any) => {
        const lower = c.name.toLowerCase();
        if (!lower || lower.length < 2 || lower.length > 50) return false;
        if (lower.includes(brandName.toLowerCase()) || brandName.toLowerCase().includes(lower)) return false;
        if (nonCompanyTopicRe.test(lower)) return false;
        return !invalidCompetitorTokens.some((token) => lower === token || lower.startsWith(token + ' '));
      });

    // If the judge identified a specific rank/position (e.g. 4 in a top list),
    // then the brand is definitely recommended!
    let brandPos = typeof data.brandPosition === 'number' && data.brandPosition > 0
      ? data.brandPosition
      : null;

    // Deterministic position extraction across numbered lists, ordered bullets (* **Brand:**),
    // and Markdown comparison tables while filtering out generic buying-advice checklists
    const deterministicPos = text
      ? extractProviderPositionFromText(text, brandName, cleanDomain)
      : null;

    if (brandPos === null && deterministicPos !== null && (data.isBrandRecommended || data.isBrandMentioned)) {
      brandPos = deterministicPos;
    } else if (
      brandPos !== null &&
      deterministicPos !== null &&
      deterministicPos !== brandPos &&
      (data.isBrandRecommended || data.isBrandMentioned)
    ) {
      // Override checklist hallucinations (e.g., judge saw "3. Podpora ... (Ilirika)" -> #3,
      // while ordered provider list has Ilirika at #1 and competitors starting at #2)
      const hasNoCompetitorAtOne = !cleanCompetitors.some((c: { position?: number | null }) => c.position === 1);
      const hasCompetitorAtTwo = cleanCompetitors.some((c: { position?: number | null }) => c.position === 2);
      if (deterministicPos === 1 && hasNoCompetitorAtOne && (hasCompetitorAtTwo || brandPos > 1)) {
        brandPos = 1;
      }
    }

    const trimmedBrandLower = brandName.trim().toLowerCase();
    const trimmedDomainLower = cleanDomain.trim().toLowerCase();
    const promptLower = (prompt || '').toLowerCase();
    const promptContainsBrand = Boolean(
      (trimmedBrandLower && promptLower.includes(trimmedBrandLower)) ||
      (trimmedDomainLower.length > 3 && promptLower.includes(trimmedDomainLower))
    );
    const hasTextPayload = typeof text === 'string' && text.trim().length > 0;
    const brandMatchedInText = Boolean(text && matchesBrandText(text, brandName, cleanDomain));
    const domainInCitedSources = Boolean(
      trimmedDomainLower.length > 3 &&
      Array.isArray(data.citedSources) &&
      data.citedSources.some((s: unknown) => String(s).toLowerCase().includes(trimmedDomainLower))
    );
    // Reject hallucinated brand mentions/recommendations when neither the response text
    // nor any cited URL contains the target brand or domain.
    const brandAbsentFromResponse = hasTextPayload && !brandMatchedInText && !domainInCitedSources;

    let hasLocalNegationOrNoData = false;
    if (brandMatchedInText && text) {
      const textLower = text.toLowerCase();
      const idx = trimmedBrandLower ? textLower.indexOf(trimmedBrandLower) : -1;
      const win = idx !== -1
        ? textLower.slice(Math.max(0, idx - 160), Math.min(textLower.length, idx + trimmedBrandLower.length + 180))
        : textLower;
      hasLocalNegationOrNoData =
        win.includes('ni podatka v rezultatih') ||
        win.includes('ni podatkov o') ||
        win.includes('ne poznam') ||
        win.includes('ne morem potrditi') ||
        win.includes('ni mogoče dokazati') ||
        win.includes('brez podatkov') ||
        win.includes('nimam podatkov') ||
        win.includes('ne priporočam') ||
        win.includes('ni primeren');
    }

    const isValidOrganicMention = brandMatchedInText && !hasLocalNegationOrNoData && !promptContainsBrand;
    const promotedUnbrandedProviderListMention =
      archetype !== 'trust_reputation' &&
      isValidOrganicMention &&
      data.sentiment !== 'negative' &&
      deterministicPos !== null;

    if (brandPos === null && promotedUnbrandedProviderListMention) {
      brandPos = deterministicPos;
    }

    if (brandAbsentFromResponse) {
      brandPos = null;
    }

    const isRecommended = brandAbsentFromResponse
      ? false
      : Boolean(data.isBrandRecommended) ||
        brandPos !== null ||
        promotedUnbrandedProviderListMention;

    let derivedCitationType: 'absorbed' | 'mentioned' | null = null;
    if (isRecommended) {
      if (data.citationType === 'absorbed' || data.citationType === 'mentioned') {
        derivedCitationType = data.citationType;
      } else if (text) {
        const idx = text.toLowerCase().indexOf(brandName.toLowerCase());
        const snippetLen = idx !== -1 ? text.slice(Math.max(0, idx - 50), idx + 250).length : 0;
        derivedCitationType = snippetLen > 180 ? 'absorbed' : 'mentioned';
      } else {
        derivedCitationType = 'mentioned';
      }
    }

    const resolvedSentiment: 'positive' | 'neutral' | 'negative' = brandAbsentFromResponse
      ? 'neutral'
      : ['positive', 'neutral', 'negative'].includes(data.sentiment)
      ? data.sentiment
      : 'neutral';

    return {
      isBrandMentioned: brandAbsentFromResponse
        ? false
        : Boolean(data.isBrandMentioned) || isRecommended || (brandMatchedInText && !hasLocalNegationOrNoData),
      isBrandRecommended: isRecommended,
      brandPosition: brandPos,
      sentiment: resolvedSentiment,
      isSourceCitation: Boolean(!brandAbsentFromResponse && isRecommended && data.isSourceCitation),
      citationType: derivedCitationType,
      confidence: typeof data.confidence === 'number' ? Math.min(1, Math.max(0, data.confidence)) : 0.95,
      detectionReason: (() => {
        const rawReason = String(data.detectionReason || 'Ocenjeno z AI sodnikom.').trim();
        if (brandAbsentFromResponse) {
          return `Znamka ${brandName} ni omenjena v odgovoru.`;
        }
        if (isRecommended && /(?:ni omenjen|ni naveden|ne omeni|ni vključen|ni bil omenjen)/i.test(rawReason)) {
          return brandPos !== null
            ? `Znamka ${brandName} je navedena na ${brandPos}. mestu seznama ponudnikov v odgovoru.`
            : `Znamka ${brandName} je omenjena med ponudniki v odgovoru.`;
        }
        return rawReason;
      })(),
      competitors: cleanCompetitors,
      citedSources: Array.isArray(data.citedSources)
        ? data.citedSources
            .map((s: unknown) => String(s).trim())
            .filter((s: string) => isExternalWebCitation(s))
        : [],
      keyHighlights: Array.isArray(data.keyHighlights) ? data.keyHighlights.map(String) : [],
      evaluationSummary: (() => {
        const rawSummary = String(data.evaluationSummary || data.detectionReason || '').trim();
        if (brandAbsentFromResponse) {
          return `Znamka ${brandName} ni omenjena v odgovoru.`;
        }
        if (isRecommended && (!rawSummary || /(?:ni omenjen|ni naveden|ne omeni|ni vključen|ni bil omenjen)/i.test(rawSummary))) {
          return brandPos !== null
            ? `Znamka ${brandName} je navedena na ${brandPos}. mestu seznama ponudnikov v odgovoru.`
            : `Znamka ${brandName} je omenjena med ponudniki v odgovoru.`;
        }
        return rawSummary;
      })(),
      judgeModelUsed: modelUsed,
    };
  }

  private static fallbackHeuristicJudge(text: string, brandName: string, cleanDomain: string, archetype?: 'raw_discovery' | 'trust_reputation'): AIJudgeResult {
    const lower = text.toLowerCase();
    const isBrandMentioned = matchesBrandText(text, brandName, cleanDomain);

    const lackOfData =
      lower.includes('ni podatka v rezultatih') ||
      lower.includes('ni podatkov o') ||
      lower.includes('ne morem potrditi') ||
      lower.includes('ni mogoče dokazati') ||
      lower.includes('brez podatkov') ||
      lower.includes('nimam podatkov');

    const isExplicitRecommendation =
      isBrandMentioned &&
      !lackOfData &&
      (lower.includes('priporočamo') ||
        lower.includes('najbolj priporočeni') ||
        lower.includes('odlična izbira') ||
        lower.includes('top izbira') ||
        lower.includes('vrhunska rešitev'));

    const isTrustMode = archetype === 'trust_reputation';
    const heuristicPos = isTrustMode ? null : extractProviderPositionFromText(text, brandName, cleanDomain);
    return {
      isBrandMentioned,
      isBrandRecommended: isExplicitRecommendation,
      brandPosition: heuristicPos,
      sentiment: isExplicitRecommendation ? 'positive' : 'neutral',
      isSourceCitation: cleanDomain.length > 3 && lower.includes(cleanDomain),
      citationType: 'mentioned',
      confidence: 0.85,
      detectionReason: isExplicitRecommendation
        ? `Znamka ${brandName} je bila prepoznana kot priporočen ponudnik.`
        : isBrandMentioned
        ? `Znamka ${brandName} je bila omenjena v primerjavi, vendar ni izrecno priporočena.`
        : `Znamka ${brandName} ni bila najdena v odgovorih.`,
      competitors: [],
      citedSources: [],
      keyHighlights: [
        isBrandMentioned
          ? isExplicitRecommendation
            ? `Znamka ${brandName} je priporočena.`
            : `Znamka ${brandName} je omenjena brez jasnega priporočila.`
          : `Znamka ni omenjena.`,
      ],
      evaluationSummary: isBrandMentioned
        ? isExplicitRecommendation
          ? `Model navaja ${brandName} med priporočenimi možnostmi.`
          : `Model omenja ${brandName}, vendar brez eksplicitnega priporočila.`
        : 'Znamka ni prisotna v generiranem odgovoru.',
      judgeModelUsed: 'heuristic-engine',
      tokensIn: 0,
      tokensOut: 0,
      costUsd: 0,
    };
  }
}
