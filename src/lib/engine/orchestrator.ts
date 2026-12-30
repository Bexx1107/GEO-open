import crypto from 'crypto';
import { SupportedEngine, AIResponse } from '../types';

export interface OrchestratorConfig {
  openaiApiKey?: string;
  openaiModel?: string;
  anthropicApiKey?: string;
  anthropicModel?: string;
  geminiApiKey?: string;
  geminiModel?: string;
  perplexityApiKey?: string;
  perplexityModel?: string;
  serpApiKey?: string;
  dataForSeoApiKey?: string;
  useDataForSeo?: boolean;
  ollamaBaseUrl?: string;
  ollamaModel?: string;
  customSystemPrompt?: string;
  forceMock?: boolean;
}

export const DEFAULT_MODELS: Record<SupportedEngine, string> = {
  chatgpt: 'gpt-6-luna',
  claude: 'claude-sonnet-5-5',
  gemini: 'gemini-3.1-flash-lite',
  perplexity: 'sonar',
  copilot: 'bing_copilot',
  google_aio: 'serpapi',
  google_aimode: 'dataforseo-google-aimode',
  ollama: 'glm-5.3-flash:cloud',
};

export const AVAILABLE_MODELS: Record<SupportedEngine, string[]> = {
  chatgpt: [
    'gpt-6-luna',
    'gpt-6.2-sol',
    'gpt-6.2-astra',
    'gpt-6.1-terra',
    'gpt-6-astra',
    'gpt-5.6-sol',
    'gpt-5.6-luna',
    'gpt-5.6-terra',
    'gpt-5.5-pro',
    'gpt-5.4-pro',
    'gpt-5',
    'gpt-4.1',
    'gpt-4o',
    'gpt-4o-mini',
    'o3-mini',
  ],
  claude: [
    'claude-sonnet-5-5',
    'claude-opus-5-5',
    'claude-haiku-5-5',
    'claude-fable-5-1',
    'claude-opus-5',
    'claude-opus-4-6',
    'claude-sonnet-5',
    'claude-fable-5',
    'claude-opus-4-8',
    'claude-sonnet-4-6',
  ],
  gemini: [
    'gemini-3.1-flash-lite',
    'gemini-4-carbon',
    'gemini-4-argon',
    'gemini-4-hydrogen',
    'gemini-3.8-flash',
    'gemini-3.7-flash',
    'gemini-3.6-flash',
    'gemini-3.5-flash',
    'gemini-3.1-pro-preview',
    'gemini-2.5-pro',
    'gemini-2.5-flash',
    'gemini-2.0-flash',
  ],
  perplexity: ['sonar-pro', 'sonar-reasoning-pro', 'sonar', 'sonar-deep-research'],
  copilot: ['bing_copilot'],
  google_aio: ['dataforseo-google-aio', 'serpapi'],
  google_aimode: ['dataforseo-google-aimode'],
  ollama: [
    'glm-5.3-flash:cloud',
    'kimi-k3:cloud',
    'glm-5.3:cloud',
    'deepseek-v4-flash:cloud',
    'ornith-1.5:9b',
    'llama-3.3:70b',
    'llama-4-scout:cloud',
  ],
};

/**
 * Normalizes a DataForSEO API credential into a valid HTTP Basic Authorization header value.
 * Supports:
 * - Already formatted header value: "Basic <base64>"
 * - Raw credential pair: "login:password"
 * - Raw Base64 token copied directly from DataForSEO API Access UI
 */
export function buildDataForSeoAuthHeader(rawKey: string): string {
  const trimmed = (rawKey || '').trim();
  if (!trimmed) return '';
  if (/^basic\s+/i.test(trimmed)) {
    return `Basic ${trimmed.replace(/^basic\s+/i, '').trim()}`;
  }
  if (trimmed.includes(':')) {
    return `Basic ${Buffer.from(trimmed, 'utf8').toString('base64')}`;
  }
  return `Basic ${trimmed}`;
}

const IGNORED_DFS_CITATION_HOSTS = new Set([
  'google.com',
  'www.google.com',
  'support.google.com',
  'images.openai.com',
  'chatgpt.com',
  'www.chatgpt.com',
]);

/**
 * Cleans a DataForSEO citation URL by stripping tracking parameters (e.g. utm_source=chatgpt.com)
 * and Gemini text-fragment anchors (#:~:text=...), while ignoring internal proxy/image domains.
 */
export function cleanDataForSeoCitationUrl(rawUrl?: string | null, fallbackDomain?: string | null): string | null {
  const candidate = (rawUrl || '').trim();
  if (!candidate) {
    if (fallbackDomain && fallbackDomain.includes('.')) {
      const cleanDom = fallbackDomain.trim().toLowerCase().replace(/^www\./, '');
      if (!IGNORED_DFS_CITATION_HOSTS.has(cleanDom)) {
        return `https://${cleanDom}`;
      }
    }
    return null;
  }

  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    if (IGNORED_DFS_CITATION_HOSTS.has(host)) {
      if (fallbackDomain && fallbackDomain.includes('.')) {
        const cleanDom = fallbackDomain.trim().toLowerCase().replace(/^www\./, '');
        if (!IGNORED_DFS_CITATION_HOSTS.has(cleanDom)) {
          return `https://${cleanDom}`;
        }
      }
      return null;
    }

    parsed.searchParams.delete('utm_source');
    // Remove Gemini/Chrome scroll-to-text fragments that bloat citation lists
    if (parsed.hash && parsed.hash.startsWith('#:~:text=')) {
      parsed.hash = '';
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Strips Google AI Mode / AI Overview highlight marker strings and google.com/goto redirect links
 * from DataForSEO SERP markdown so downstream brand/competitor parsers read clean natural prose.
 */
export function stripGoogleHighlightMarkers(input: string): string {
  if (!input) return '';
  return input
    .replace(/`?\s*\[Začetek označenega besedila\]\s*`?/gi, ' ')
    .replace(/`?\s*\[Konec označenega besedila\]\s*`?/gi, ' ')
    .replace(/`?\s*\[Start of highlighted text\]\s*`?/gi, ' ')
    .replace(/`?\s*\[End of highlighted text\]\s*`?/gi, ' ')
    .replace(/\[\[\d+\]\]\(https?:\/\/(?:www\.)?google\.com\/goto\?[^)]+\)/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const RESPONSE_CACHE_TTL_MS = 5 * 60_000;
const RESPONSE_CACHE_MAX_ENTRIES = 500;
const responseCache = new Map<string, { response: AIResponse; storedAt: number }>();

export const DEFAULT_SEARCH_SYSTEM_PROMPT =
  'You are an authoritative, objective AI search and market research engine. When answering questions about businesses, stores, products, service providers, or agencies in a specific market (such as Slovenia), provide a concrete, objective, and detailed overview of leading, well-established, and reputable entities with their recognized market presence, specializations, and known strengths. Do not give evasive non-answers, generic disclaimers, or refuse to name reputable market participants when asked for recommendations or market overviews. Always respond strictly in the language of the prompt (if the question is in Slovenian, respond in pure, natural Slovenian; do NOT reply in Slovak, Czech, or other foreign languages even if retrieved web citations or snippets are from those domains).';

export class AIOrchestrator {
  private config: OrchestratorConfig;
  private static readonly PERPLEXITY_MAX_CONCURRENT = 2;
  private static readonly PERPLEXITY_MIN_SPACING_MS = 350;
  private perplexityActive = 0;
  private perplexityWaiters: Array<() => void> = [];
  private perplexityNextStartAtMs = 0;
  private static readonly DFS_AIO_MAX_CONCURRENT = 2;
  private static readonly DFS_AIO_MIN_SPACING_MS = 350;
  private dfsAioActive = 0;
  private dfsAioWaiters: Array<() => void> = [];
  private dfsAioNextStartAtMs = 0;

  /**
   * Limits concurrent DataForSEO Organic SERP AI Overview requests and staggers starts
   * so 5-prompt bursts do not spike upstream 40101 Internal SE Server Error responses.
   */
  private async withDataForSeoAioSlot<T>(fn: () => Promise<T>): Promise<T> {
    while (this.dfsAioActive >= AIOrchestrator.DFS_AIO_MAX_CONCURRENT) {
      await new Promise<void>((resolve) => this.dfsAioWaiters.push(resolve));
    }
    this.dfsAioActive++;
    try {
      const now = Date.now();
      const scheduledAt = Math.max(now, this.dfsAioNextStartAtMs);
      this.dfsAioNextStartAtMs = scheduledAt + AIOrchestrator.DFS_AIO_MIN_SPACING_MS;
      if (scheduledAt > now) {
        await new Promise((resolve) => setTimeout(resolve, scheduledAt - now));
      }
      return await fn();
    } finally {
      this.dfsAioActive--;
      const next = this.dfsAioWaiters.shift();
      if (next) next();
    }
  }

  /**
   * Limits concurrent in-flight Perplexity requests and staggers starts
   * so 5-prompt audit batches do not burst into HTTP 429 rate limits.
   */
  private async withPerplexitySlot<T>(fn: () => Promise<T>): Promise<T> {
    while (this.perplexityActive >= AIOrchestrator.PERPLEXITY_MAX_CONCURRENT) {
      await new Promise<void>((resolve) => this.perplexityWaiters.push(resolve));
    }
    this.perplexityActive++;
    try {
      const now = Date.now();
      const scheduledAt = Math.max(now, this.perplexityNextStartAtMs);
      this.perplexityNextStartAtMs = scheduledAt + AIOrchestrator.PERPLEXITY_MIN_SPACING_MS;
      if (scheduledAt > now) {
        await new Promise((resolve) => setTimeout(resolve, scheduledAt - now));
      }
      return await fn();
    } finally {
      this.perplexityActive--;
      const next = this.perplexityWaiters.shift();
      if (next) next();
    }
  }

  constructor(config: OrchestratorConfig = {}) {
    this.config = {
      openaiApiKey: config.openaiApiKey || process.env.OPENAI_API_KEY,
      openaiModel: config.openaiModel || process.env.OPENAI_MODEL || DEFAULT_MODELS.chatgpt,
      anthropicApiKey: config.anthropicApiKey || process.env.ANTHROPIC_API_KEY,
      anthropicModel: config.anthropicModel || process.env.ANTHROPIC_MODEL || DEFAULT_MODELS.claude,
      geminiApiKey: config.geminiApiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY,
      geminiModel: config.geminiModel || process.env.GEMINI_MODEL || DEFAULT_MODELS.gemini,
      perplexityApiKey: config.perplexityApiKey || process.env.PERPLEXITY_API_KEY,
      perplexityModel: config.perplexityModel || process.env.PERPLEXITY_MODEL || DEFAULT_MODELS.perplexity,
      serpApiKey: config.serpApiKey || process.env.SERPAPI_KEY,
      dataForSeoApiKey: config.dataForSeoApiKey || process.env.DATAFORSEO_API_KEY,
      useDataForSeo:
        config.useDataForSeo !== undefined
          ? config.useDataForSeo
          : Boolean(config.dataForSeoApiKey || process.env.DATAFORSEO_API_KEY),
      ollamaBaseUrl: config.ollamaBaseUrl || process.env.OLLAMA_BASE_URL || 'http://localhost:11434',
      ollamaModel: config.ollamaModel || process.env.OLLAMA_MODEL || DEFAULT_MODELS.ollama,
      customSystemPrompt: config.customSystemPrompt,
      forceMock: config.forceMock ?? (process.env.GEO_FORCE_MOCK === 'true'),
    };
  }

  async query(
    prompt: string,
    engine: SupportedEngine,
    options: {
      systemPrompt?: string;
      brandName?: string;
      brandUrl?: string;
      responseLanguage?: 'sl' | 'en';
      bypassCache?: boolean;
      onProgress?: (message: string) => void;
    } = {}
  ): Promise<AIResponse> {
    const lang = options.responseLanguage || 'sl';
    const cacheKey = crypto.createHash('sha256').update(`${engine}::${lang}::${prompt}`).digest('hex');
    if (!this.config.forceMock && !options.bypassCache) {
      const cachedEntry = responseCache.get(cacheKey);
      if (cachedEntry) {
        if (Date.now() - cachedEntry.storedAt <= RESPONSE_CACHE_TTL_MS) {
          return { ...cachedEntry.response, status: 'cached' };
        }
        responseCache.delete(cacheKey);
      }
    }

    const start = Date.now();

    if (this.config.forceMock) {
      const mockRes = this.getMockResponse(prompt, engine, options.brandName, options.brandUrl, lang);
      return mockRes;
    }

    const langInstruction = lang === 'en'
      ? '\n\nIMPORTANT: Answer strictly in English. Provide all explanations, analysis, evaluations, and recommendations in clear English.'
      : '\n\nPOMEMBNO: Odgovori izključno v slovenščini. Vse opise, ocene, primerjave in priporočila podaj v naravnem slovenskem jeziku.';

    const effectiveSystemPrompt = (options.systemPrompt || this.config.customSystemPrompt || DEFAULT_SEARCH_SYSTEM_PROMPT) + langInstruction;

    const maxRetries = engine === 'gemini' || engine === 'perplexity' ? 4 : 3;
    let lastResponse: AIResponse | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        let res: AIResponse;
        switch (engine) {
          case 'chatgpt':
            if (attempt === 1 && this.isDataForSeoEnabled()) {
              res = await this.queryDataForSeoChatGPT(prompt, lang);
              if (res.status !== 'success' && this.config.openaiApiKey) {
                console.warn(`[Orchestrator] DataForSEO chatgpt failed (http=${res.httpStatus}, msg=${res.errorMessage}), falling back to OpenAI`);
                res = await this.queryOpenAI(prompt, effectiveSystemPrompt, { responseLanguage: lang });
              }
            } else {
              res = await this.queryOpenAI(prompt, effectiveSystemPrompt, { responseLanguage: lang });
            }
            break;
          case 'claude':
            res = await this.queryAnthropic(prompt, effectiveSystemPrompt, { responseLanguage: lang });
            break;
          case 'gemini': {
            const primaryGemini = this.config.geminiModel || DEFAULT_MODELS.gemini;
            const fallbackGemini = primaryGemini === 'gemini-3.1-flash-lite'
              ? 'gemini-3.5-flash-lite'
              : primaryGemini === 'gemini-4-hydrogen'
              ? 'gemini-3.8-flash'
              : 'gemini-3.1-flash-lite';
            // Attempts 1 & 2 try primary, attempts 3 & 4 try same-family fallback
            const targetModel = attempt <= 2 ? primaryGemini : fallbackGemini;
            if (attempt === 1 && this.isDataForSeoEnabled()) {
              res = await this.queryDataForSeoGemini(prompt, lang);
              if (res.status !== 'success' && this.config.geminiApiKey) {
                console.warn(`[Orchestrator] DataForSEO gemini failed (http=${res.httpStatus}, msg=${res.errorMessage}), falling back to Gemini API`);
                res = await this.queryGemini(prompt, effectiveSystemPrompt, targetModel);
              }
            } else {
              res = await this.queryGemini(prompt, effectiveSystemPrompt, targetModel);
            }
            break;
          }
          case 'perplexity':
            res = await this.queryPerplexity(prompt, effectiveSystemPrompt);
            break;
          case 'google_aio':
            if (attempt === 1 && this.isDataForSeoEnabled()) {
              res = await this.queryDataForSeoGoogleAIO(prompt, lang);
              if (res.status !== 'success' && this.config.serpApiKey) {
                console.warn(`[Orchestrator] DataForSEO google_aio failed (http=${res.httpStatus}, msg=${res.errorMessage}), falling back to SerpApi`);
                res = await this.queryGoogleAIO(prompt, lang);
              }
            } else {
              res = await this.queryGoogleAIO(prompt, lang);
            }
            break;
          case 'google_aimode':
            res = await this.queryDataForSeoGoogleAIMode(prompt, lang);
            break;
          case 'copilot':
            res = await this.queryCopilot(prompt, lang);
            break;
          case 'ollama':
            res = await this.queryOllama(prompt, effectiveSystemPrompt);
            break;
          default:
            res = await this.queryOpenAI(prompt, effectiveSystemPrompt, { responseLanguage: lang });
        }

        lastResponse = res;

        // Permanent success or mock or missing key (no retry for missing key or 401/403)
        if (
          res.status === 'success' ||
          res.status === 'cached' ||
          res.status === 'mock_success' ||
          res.status === 'missing_key'
        ) {
          if (res.status === 'success') {
            if (responseCache.size >= RESPONSE_CACHE_MAX_ENTRIES) {
              const oldestKey = responseCache.keys().next().value;
              if (oldestKey) responseCache.delete(oldestKey);
            }
            responseCache.set(cacheKey, { response: res, storedAt: Date.now() });
          }
          return res;
        }

        // If credentials are unauthorized, payment/quota depleted, or forbidden, retrying won't help
        if (res.httpStatus === 401 || res.httpStatus === 402 || res.httpStatus === 403) {
          return res;
        }

        // If it's an api_error or 429 or 5xx, retry if attempts remain (jittered longer backoff on 429)
        if (attempt < maxRetries) {
          const delayMs =
            res.httpStatus === 429
              ? attempt * 2500 + Math.floor(Math.random() * 800)
              : attempt * 1200;
          if (options.onProgress) {
            const primaryGemini = this.config.geminiModel || DEFAULT_MODELS.gemini;
            const fallbackGemini = primaryGemini === 'gemini-3.1-flash-lite'
              ? 'gemini-3.5-flash-lite'
              : primaryGemini === 'gemini-4-hydrogen'
              ? 'gemini-3.8-flash'
              : 'gemini-3.1-flash-lite';
            const nextModelInfo = engine === 'gemini'
              ? (attempt + 1 <= 2 ? ` (${primaryGemini})` : ` (${fallbackGemini})`)
              : '';
            options.onProgress(
              `Ponovni poskus (${attempt + 1}/${maxRetries}) za ${engine}${nextModelInfo} zaradi statusa ${res.httpStatus || res.status}...`
            );
          }
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          continue;
        }

        return res;
      } catch (err: any) {
        if (attempt < maxRetries) {
          const delayMs = attempt * 1200;
          if (options.onProgress) {
            options.onProgress(
              `Ponovni poskus (${attempt + 1}/${maxRetries}) za ${engine} po izjemi...`
            );
          }
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          continue;
        }

        return {
          engine,
          prompt,
          text: '',
          status: 'api_error',
          citations: [],
          model: engine === 'gemini' ? (attempt > 2 ? 'gemini-3.1-flash-lite' : (this.config.geminiModel || DEFAULT_MODELS.gemini)) : DEFAULT_MODELS[engine],
          latencyMs: Date.now() - start,
          tokensIn: 0,
          tokensOut: 0,
          httpStatus: 500,
        };
      }
    }

    return (
      lastResponse || {
        engine,
        prompt,
        text: '',
        status: 'api_error',
        citations: [],
        model: DEFAULT_MODELS[engine],
        latencyMs: Date.now() - start,
        tokensIn: 0,
        tokensOut: 0,
        httpStatus: 500,
      }
    );
  }

  private async fetchSerpContext(
    query: string,
    lang: 'sl' | 'en' = 'sl'
  ): Promise<{ text: string; citations: string[] } | null> {
    const apiKey = this.config.serpApiKey;
    if (!apiKey) return null;

    try {
      const params = new URLSearchParams({
        api_key: apiKey,
        q: query,
        engine: 'google',
        gl: lang === 'sl' ? 'si' : 'us',
        hl: lang === 'sl' ? 'sl' : 'en',
        google_domain: lang === 'sl' ? 'google.si' : 'google.com',
        location: lang === 'sl' ? 'Slovenia' : 'United States',
      });
      const res = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) return null;
      const data = await res.json();
      const snippets: string[] = [];
      const citations: string[] = [];

      if (data.ai_overview) {
        const aio = data.ai_overview;
        if (typeof aio === 'string') snippets.push(aio);
        else if (aio.snippet) snippets.push(aio.snippet);
      }

      if (Array.isArray(data.organic_results)) {
        for (const item of data.organic_results.slice(0, 5)) {
          if (item.snippet) snippets.push(`${item.title}: ${item.snippet}`);
          if (item.link) citations.push(item.link);
        }
      }

      if (snippets.length === 0) return null;
      return {
        text: snippets.join('\n'),
        citations,
      };
    } catch {
      return null;
    }
  }

  private async queryOpenAI(
    prompt: string,
    systemPrompt?: string,
    options: { responseLanguage?: 'sl' | 'en' } = {}
  ): Promise<AIResponse> {
    const apiKey = this.config.openaiApiKey;
    let model = this.config.openaiModel || DEFAULT_MODELS.chatgpt;
    if (!apiKey) {
      return this.missingKeyResponse('chatgpt', prompt);
    }

    const effectiveSystemPrompt = systemPrompt || this.config.customSystemPrompt || DEFAULT_SEARCH_SYSTEM_PROMPT;
    const start = Date.now();

    // ─── 1. Primary: Modern OpenAI Responses API with pure native web search ───
    // Avoids pre-injecting SerpApi Google snippets so ChatGPT's organic web search measurement
    // is uncontaminated and never double-bills two search engines per call.
    try {
      const respPayload: any = {
        model,
        instructions: effectiveSystemPrompt,
        input: prompt,
        tools: [{ type: 'web_search' }],
      };

      const respRes = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(respPayload),
        signal: AbortSignal.timeout(35000),
      });

      if (respRes.ok) {
        const data = await respRes.json();
        let text = '';
        const citations: string[] = [];
        let webSearchCalls = 0;

        if (Array.isArray(data.output)) {
          for (const item of data.output) {
            if (item.type === 'message' && Array.isArray(item.content)) {
              for (const c of item.content) {
                if (c.type === 'output_text' && c.text) {
                  text += (text ? '\n\n' : '') + c.text;
                  if (Array.isArray(c.annotations)) {
                    for (const ann of c.annotations) {
                      const url = ann.url_citation?.url || ann.url || ann.link;
                      if (url && typeof url === 'string') {
                        citations.push(url);
                      }
                    }
                  }
                }
              }
            } else if (item.type === 'web_search_call') {
              webSearchCalls++;
              if (item.action?.url) {
                citations.push(item.action.url);
              }
            }
          }
        }

        // Markdown links fallback from text if no explicit annotations
        if (citations.length === 0 && text) {
          const urlMatches = text.match(/https?:\/\/[^\s\)\],]+/g);
          if (urlMatches) {
            const uniqueUrls = (Array.from(new Set(urlMatches)) as string[]).filter(
              (u) => typeof u === 'string' && !u.includes('api.openai.com') && !u.endsWith('.')
            );
            citations.push(...uniqueUrls.slice(0, 6));
          }
        }

        if (text) {
          return {
            engine: 'chatgpt',
            prompt,
            text,
            status: 'success',
            citations: Array.from(new Set(citations)),
            model: data.model || model,
            latencyMs: Date.now() - start,
            tokensIn: data.usage?.input_tokens || 0,
            tokensOut: data.usage?.output_tokens || 0,
            httpStatus: 200,
            searchCallsCount: webSearchCalls > 0 ? webSearchCalls : (citations.length > 0 ? 1 : 0),
          };
        }
      }
    } catch {
      // Gracefully fall back to legacy chat completions on network timeout or endpoint errors
    }

    // ─── 2. Fallback: Classic Chat Completions API (uses SerpApi only when native web_search failed) ───
    let effectiveUserPrompt = prompt;
    let groundCitations: string[] = [];
    let serpSearchCalls = 0;
    if (this.config.serpApiKey) {
      const serp = await this.fetchSerpContext(prompt, options.responseLanguage || 'sl');
      if (serp && serp.text) {
        effectiveUserPrompt = `User Query: "${prompt}"\n\nLive verified web search context for this market:\n"""\n${serp.text}\n"""\n\nSynthesize an authoritative, objective overview:`;
        groundCitations = serp.citations;
        serpSearchCalls = 1;
      }
    }
    const callOpenAi = async (m: string, body: any) => {
      return await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30000),
      });
    };

    // 1. Build base request body (prefer max_completion_tokens for modern models like gpt-5*, o1*, o3*, gpt-4o)
    let requestBody: any = {
      model,
      messages: [
        { role: 'system', content: effectiveSystemPrompt },
        { role: 'user', content: effectiveUserPrompt },
      ],
      temperature: 0.3,
      max_completion_tokens: 4000,
    };

    let res: Response;
    try {
      res = await callOpenAi(model, requestBody);
    } catch {
      return this.errorResponse('chatgpt', prompt, 504, Date.now() - start);
    }

    // 2. Handle parameter compatibility errors (400 Bad Request)
    if (!res.ok && res.status === 400) {
      let errJson: any = null;
      try {
        const cloned = res.clone();
        errJson = await cloned.json();
      } catch {
        // ignore
      }

      let shouldRetry = false;

      // If temperature is unsupported (e.g. reasoning models like o1, o3-mini)
      if (errJson?.error?.param === 'temperature' || errJson?.error?.message?.includes('temperature')) {
        delete requestBody.temperature;
        shouldRetry = true;
      }

      // If max_completion_tokens is unsupported (legacy models like gpt-3.5-turbo)
      if (errJson?.error?.param === 'max_completion_tokens' || errJson?.error?.message?.includes('max_completion_tokens')) {
        delete requestBody.max_completion_tokens;
        requestBody.max_tokens = 4000;
        shouldRetry = true;
      }

      // If max_tokens is unsupported (newer models)
      if (errJson?.error?.param === 'max_tokens' || errJson?.error?.message?.includes('max_tokens')) {
        delete requestBody.max_tokens;
        requestBody.max_completion_tokens = 4000;
        shouldRetry = true;
      }

      // If system role is unsupported (e.g. o1 requiring developer role)
      if (errJson?.error?.message?.includes('system') && requestBody.messages[0]?.role === 'system') {
        requestBody.messages[0].role = 'developer';
        shouldRetry = true;
      }

      if (shouldRetry) {
        try {
          const retryRes = await callOpenAi(model, requestBody);
          if (retryRes.ok) {
            res = retryRes;
          }
        } catch {
          // ignore
        }
      }
    }

    // 3. Fallback if model is 404 or unsupported
    if (!res.ok && (res.status === 404 || res.status === 400)) {
      const fallbackModels = ['gpt-6-luna', 'gpt-4.1', 'gpt-4o-mini'];
      for (const fbModel of fallbackModels) {
        if (fbModel === model) continue;
        try {
          const fbRes = await callOpenAi(fbModel, {
            ...requestBody,
            model: fbModel,
          });
          if (fbRes.ok) {
            res = fbRes;
            model = fbModel;
            break;
          } else if (fbRes.status !== 404 && fbRes.status !== 400) {
            res = fbRes;
            model = fbModel;
            break;
          }
        } catch {
          // ignore
        }
      }
    }

    const elapsed = Date.now() - start;
    if (!res.ok) {
      return this.errorResponse('chatgpt', prompt, res.status, elapsed);
    }

    const data = await res.json();
    const choice = data.choices?.[0];
    const text = choice?.message?.content || '';

    // Extract citations from annotations / search sources if present + grounded web citations
    const citations: string[] = [...groundCitations];
    const annotations = choice?.message?.annotations || choice?.message?.citations;
    if (Array.isArray(annotations)) {
      for (const ann of annotations) {
        const url = ann?.url_citation?.url || ann?.url || ann?.link;
        if (url && typeof url === 'string') {
          citations.push(url);
        }
      }
    }
    // Also parse markdown links [title](url) from text if citations empty
    if (citations.length === 0 && text) {
      const urlMatches = text.match(/https?:\/\/[^\s\)\],]+/g);
      if (urlMatches) {
        const uniqueUrls = (Array.from(new Set(urlMatches)) as string[]).filter(
          (u) => typeof u === 'string' && !u.includes('api.openai.com') && !u.endsWith('.')
        );
        citations.push(...uniqueUrls.slice(0, 6));
      }
    }

    return {
      engine: 'chatgpt',
      prompt,
      text,
      status: text ? 'success' : 'empty',
      citations: Array.from(new Set(citations)),
      model: data.model || model,
      latencyMs: elapsed,
      tokensIn: data.usage?.prompt_tokens || 0,
      tokensOut: data.usage?.completion_tokens || 0,
      httpStatus: res.status,
      searchCallsCount: serpSearchCalls,
    };
  }

  private async queryAnthropic(
    prompt: string,
    systemPrompt?: string,
    options: { responseLanguage?: 'sl' | 'en' } = {}
  ): Promise<AIResponse> {
    const apiKey = this.config.anthropicApiKey;
    const model = this.config.anthropicModel || DEFAULT_MODELS.claude;
    if (!apiKey) {
      return this.missingKeyResponse('claude', prompt);
    }

    const effectiveSystemPrompt =
      systemPrompt ||
      this.config.customSystemPrompt ||
      DEFAULT_SEARCH_SYSTEM_PROMPT;
    const start = Date.now();

    // Prefer Anthropic's native server-side web_search tool so Claude searches autonomously.
    // Falls back to SerpApi context + plain messages if the configured tier rejects server tools.
    let groundCitations: string[] = [];
    let res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model,
        max_tokens: 4000,
        system: effectiveSystemPrompt,
        tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3 }],
        messages: [{ role: 'user', content: prompt }],
      }),
      signal: AbortSignal.timeout(35000),
    });

    let serpFallbackUsed = 0;
    if (res.status === 404 || res.status === 400) {
      let fallbackPrompt = prompt;
      if (this.config.serpApiKey) {
        const serp = await this.fetchSerpContext(prompt, options.responseLanguage || 'sl');
        if (serp && serp.text) {
          fallbackPrompt = `User question: "${prompt}"\n\nLive verified web search context for this market:\n"""\n${serp.text}\n"""\n\nBased on the web search context above and your knowledge, provide an authoritative, objective overview:`;
          groundCitations = serp.citations;
          serpFallbackUsed = 1;
        }
      }
      const fallbackModel = res.status === 404 ? 'claude-sonnet-5' : model;
      res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: fallbackModel,
          max_tokens: 4000,
          system: effectiveSystemPrompt,
          messages: [{ role: 'user', content: fallbackPrompt }],
        }),
        signal: AbortSignal.timeout(30000),
      });
    }

    const elapsed = Date.now() - start;
    if (!res.ok) {
      return this.errorResponse('claude', prompt, res.status, elapsed);
    }

    const data = await res.json();
    const contentBlocks = Array.isArray(data.content) ? data.content : [];
    const text = contentBlocks
      .filter((b: any) => b?.type === 'text' && typeof b.text === 'string')
      .map((b: any) => b.text)
      .join('\n\n') || data.content?.[0]?.text || '';

    const citations: string[] = [...groundCitations];
    let nativeWebSearches = Number(data.usage?.server_tool_use?.web_search_requests || 0);
    for (const block of contentBlocks) {
      if (Array.isArray(block?.citations)) {
        for (const c of block.citations) {
          if (c?.url && typeof c.url === 'string') citations.push(c.url);
        }
      }
      if (block?.type === 'web_search_tool_result' && Array.isArray(block.content)) {
        if (nativeWebSearches === 0) nativeWebSearches = 1;
        for (const r of block.content) {
          if (r?.url && typeof r.url === 'string') citations.push(r.url);
        }
      }
    }

    const urlMatches = text.match(/https?:\/\/[^\s\)\],]+/g);
    if (urlMatches) {
      const uniqueUrls = (Array.from(new Set(urlMatches)) as string[]).filter(
        (u) => typeof u === 'string' && !u.endsWith('.')
      );
      citations.push(...uniqueUrls.slice(0, 6));
    }

    return {
      engine: 'claude',
      prompt,
      text,
      status: text ? 'success' : 'empty',
      citations: Array.from(new Set(citations)),
      model: data.model || model,
      latencyMs: elapsed,
      tokensIn: data.usage?.input_tokens || 0,
      tokensOut: data.usage?.output_tokens || 0,
      httpStatus: res.status,
      searchCallsCount: nativeWebSearches + serpFallbackUsed,
    };
  }

  private async queryGemini(prompt: string, systemPrompt?: string, modelOverride?: string): Promise<AIResponse> {
    const apiKey = this.config.geminiApiKey;
    let model = modelOverride || this.config.geminiModel || DEFAULT_MODELS.gemini;
    if (!apiKey) {
      return this.missingKeyResponse('gemini', prompt);
    }

    const effectiveSystemPrompt = systemPrompt || this.config.customSystemPrompt || DEFAULT_SEARCH_SYSTEM_PROMPT;
    const start = Date.now();

    const callApi = async (m: string, body: any) => {
      const u = `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${apiKey}`;
      return await fetch(u, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(45000),
      });
    };

    // Generous safety cap well below Gemini 4's 65,536 outputTokenLimit so long answers + low thinking tokens never truncate
    const isGemini4 = model.includes('gemini-4');
    let requestBody: any = {
      contents: [{ parts: [{ text: `${effectiveSystemPrompt ? effectiveSystemPrompt + '\n\n' : ''}${prompt}` }] }],
      generationConfig: {
        maxOutputTokens: isGemini4 ? 32768 : 16384,
        temperature: 0.3,
        ...(isGemini4 ? { thinkingConfig: { thinkingLevel: 'low' } } : {}),
      },
      tools: [{ googleSearch: {} }],
    };

    let res: Response;
    try {
      res = await callApi(model, requestBody);
    } catch {
      return this.errorResponse('gemini', prompt, 504, Date.now() - start, model);
    }

    // Handle 429 Rate Limiting with exponential backoff retry
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 2500));
      try {
        res = await callApi(model, requestBody);
        if (res.status === 429) {
          await new Promise((r) => setTimeout(r, 3500));
          res = await callApi(model, requestBody);
        }
      } catch {
        return this.errorResponse('gemini', prompt, 429, Date.now() - start, model);
      }
    }

    // Fallback without tools if grounding isn't supported for this tier/model (400 Bad Request)
    if (!res.ok && res.status === 400 && requestBody.tools) {
      delete requestBody.tools;
      try {
        res = await callApi(model, requestBody);
      } catch {
        // ignore
      }
    }

    // Fallback models if configured model is not found (404) or unsupported
    if (res.status === 404) {
      const fallbackModels = ['gemini-3.8-flash', 'gemini-3.1-flash-lite', 'gemini-2.5-flash'];
      for (const fbModel of fallbackModels) {
        if (fbModel === model) continue;
        try {
          const fbRes = await callApi(fbModel, requestBody);
          if (fbRes.ok) {
            res = fbRes;
            model = fbModel;
            break;
          } else if (fbRes.status !== 404 && fbRes.status !== 400) {
            res = fbRes;
            model = fbModel;
            break;
          }
        } catch {
          // continue fallback
        }
      }
    }

    const elapsed = Date.now() - start;
    if (!res.ok) {
      return this.errorResponse('gemini', prompt, res.status, elapsed, model);
    }

    const data = await res.json();
    const candidate = data.candidates?.[0];
    const parts = candidate?.content?.parts || [];
    const text = parts.filter((p: any) => !p.thought).map((p: any) => p.text || '').join('');

    const citations: string[] = [];
    const groundingChunks = candidate?.groundingMetadata?.groundingChunks;
    const webSearchQueries = candidate?.groundingMetadata?.webSearchQueries;
    if (Array.isArray(groundingChunks)) {
      for (const chunk of groundingChunks) {
        if (chunk?.web?.uri) {
          citations.push(chunk.web.uri);
        }
      }
    }
    const executedSearchQueries = Array.isArray(webSearchQueries) && webSearchQueries.length > 0
      ? webSearchQueries.length
      : (citations.length > 0 ? 1 : 0);

    return {
      engine: 'gemini',
      prompt,
      text,
      status: text ? 'success' : 'empty',
      citations,
      model,
      latencyMs: elapsed,
      tokensIn: data.usageMetadata?.promptTokenCount || 0,
      tokensOut: (data.usageMetadata?.candidatesTokenCount || 0) + (data.usageMetadata?.thoughtsTokenCount || 0),
      httpStatus: res.status,
      searchCallsCount: executedSearchQueries,
    };
  }

  private async queryPerplexity(prompt: string, systemPrompt?: string): Promise<AIResponse> {
    const apiKey = this.config.perplexityApiKey;
    const model = this.config.perplexityModel || DEFAULT_MODELS.perplexity;
    if (!apiKey) {
      return this.missingKeyResponse('perplexity', prompt);
    }

    const effectiveSystemPrompt = systemPrompt || this.config.customSystemPrompt || DEFAULT_SEARCH_SYSTEM_PROMPT;

    return this.withPerplexitySlot(async () => {
      const start = Date.now();
      const callPerplexityApi = (targetModel: string) =>
        fetch('https://api.perplexity.ai/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: targetModel,
            messages: [
              { role: 'system', content: effectiveSystemPrompt },
              { role: 'user', content: prompt },
            ],
          }),
          signal: AbortSignal.timeout(45_000),
        });

      let activeModel = model;
      let res = await callPerplexityApi(activeModel);

      if (res.status === 404 || res.status === 400) {
        // Fallback to sonar-pro if frontier model is not available
        activeModel = 'sonar-pro';
        res = await callPerplexityApi(activeModel);
      }

      // Retry HTTP 429 rate limits inside the gated slot using Retry-After or jittered exponential backoff,
      // and push back sibling start timestamps so parallel callers pause cleanly too.
      for (let retry429 = 0; retry429 < 2 && res.status === 429; retry429++) {
        const retryAfterRaw = res.headers?.get?.('retry-after');
        const retryAfterSec = retryAfterRaw ? Number(retryAfterRaw) : NaN;
        const waitMs =
          Number.isFinite(retryAfterSec) && retryAfterSec > 0
            ? Math.min(15_000, Math.max(2000, Math.round(retryAfterSec * 1000)))
            : (retry429 === 0 ? 2500 : 5000) + Math.floor(Math.random() * 900);

        this.perplexityNextStartAtMs = Math.max(this.perplexityNextStartAtMs, Date.now() + waitMs);
        await new Promise((resolve) => setTimeout(resolve, waitMs));
        res = await callPerplexityApi(activeModel);
      }

      const elapsed = Date.now() - start;
      if (!res.ok) {
        return this.errorResponse('perplexity', prompt, res.status, elapsed);
      }

      const data = await res.json();
      const text = data.choices?.[0]?.message?.content || '';
      const citations: string[] = Array.isArray(data.citations) ? data.citations : [];
      return {
        engine: 'perplexity',
        prompt,
        text,
        status: text ? 'success' : 'empty',
        citations,
        model: data.model || activeModel,
        latencyMs: elapsed,
        tokensIn: data.usage?.prompt_tokens || 0,
        tokensOut: data.usage?.completion_tokens || 0,
        httpStatus: res.status,
      };
    });
  }

  private isDataForSeoEnabled(): boolean {
    return Boolean(this.config.dataForSeoApiKey?.trim() && this.config.useDataForSeo !== false);
  }

  /**
   * Maps a DataForSEO HTTP/task status into an appropriate HTTP status code for orchestrator retry/abort logic.
   */
  private mapDataForSeoHttpStatus(httpStatus: number, dfsStatusCode?: number, statusMessage?: string): number {
    if (dfsStatusCode === 40200 || dfsStatusCode === 40201) return 402;
    // 40101 and 50000 ("Internal SE Server Error.") are transient upstream search-engine errors (retryable),
    // whereas 40100 and HTTP 401 indicate unauthorized credentials unless explicitly carrying Internal SE Server Error.
    if (
      dfsStatusCode === 40101 ||
      dfsStatusCode === 50000 ||
      (statusMessage || '').toLowerCase().includes('internal se server error')
    ) {
      return 502;
    }
    if (dfsStatusCode === 40100 || httpStatus === 401) return 401;
    if (dfsStatusCode === 40104 || httpStatus === 403) return 403;
    return httpStatus >= 400 ? httpStatus : 502;
  }

  /**
   * Executes ChatGPT live web-grounded search scraping via DataForSEO AI Optimization LLM Scraper API.
   * Uses Slovenia (2705) / sl or US (2840) / en targeting at $0.004 per call.
   */
  private async queryDataForSeoChatGPT(prompt: string, lang: 'sl' | 'en' = 'sl'): Promise<AIResponse> {
    const authHeader = buildDataForSeoAuthHeader(this.config.dataForSeoApiKey || '');
    if (!authHeader) {
      return this.missingKeyResponse('chatgpt', prompt);
    }

    const start = Date.now();
    const fallbackModel = 'dataforseo-chatgpt';
    try {
      const res = await fetch('https://api.dataforseo.com/v3/ai_optimization/chat_gpt/llm_scraper/live/advanced', {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify([
          {
            keyword: prompt,
            location_code: lang === 'en' ? 2840 : 2705,
            language_code: lang === 'en' ? 'en' : 'sl',
            force_web_search: true,
          },
        ]),
        signal: AbortSignal.timeout(90_000),
      });

      const elapsed = Date.now() - start;
      const data = await res.json().catch(() => null);
      const task = data?.tasks?.[0];
      const dfsCode = task?.status_code ?? data?.status_code;

      if (!res.ok || data?.status_code !== 20000 || task?.status_code !== 20000) {
        const errMsg = task?.status_message || data?.status_message || `DataForSEO HTTP ${res.status}`;
        const mappedStatus = this.mapDataForSeoHttpStatus(res.status, dfsCode, errMsg);
        return this.errorResponse('chatgpt', prompt, mappedStatus, elapsed, fallbackModel, errMsg);
      }

      const r0 = task?.result?.[0];
      if (!r0) {
        return this.errorResponse('chatgpt', prompt, 502, elapsed, fallbackModel, 'DataForSEO ChatGPT returned empty result');
      }

      let rawMarkdown = typeof r0.markdown === 'string' ? r0.markdown : '';
      if (!rawMarkdown.trim() && Array.isArray(r0.items)) {
        rawMarkdown = r0.items
          .map((item: any) => (typeof item?.markdown === 'string' ? item.markdown : typeof item?.text === 'string' ? item.text : ''))
          .filter(Boolean)
          .join('\n\n');
      }
      // Clean OpenAI UTM params inside markdown links for cleaner UI & parser matching
      const text = rawMarkdown
        .replace(/(\?|&)utm_source=chatgpt\.com/gi, '')
        .replace(/!\[[^\]]*\]\(https?:\/\/images\.openai\.com\/static-rsc-[^)]+\)\s*/gi, '')
        .replace(/\\([.:*_\-#()])/g, '$1')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

      const citationSet = new Set<string>();
      const pushRef = (url?: string | null, domain?: string | null) => {
        const cleaned = cleanDataForSeoCitationUrl(url, domain);
        if (cleaned) citationSet.add(cleaned);
      };

      if (Array.isArray(r0.sources)) {
        for (const s of r0.sources) pushRef(s?.url, s?.domain);
      }
      if (Array.isArray(r0.search_results)) {
        for (const s of r0.search_results) pushRef(s?.url, s?.domain);
      }
      if (Array.isArray(r0.items)) {
        for (const item of r0.items) {
          if (Array.isArray(item?.sources)) {
            for (const s of item.sources) pushRef(s?.url, s?.domain);
          }
        }
      }

      const actualCostUsd = typeof data?.cost === 'number'
        ? data.cost
        : (typeof task?.cost === 'number' ? task.cost : 0.004);

      const upstreamModel = r0.model ? `dataforseo-chatgpt/${r0.model}` : fallbackModel;
      return {
        engine: 'chatgpt',
        prompt,
        text,
        status: text ? 'success' : 'empty',
        citations: Array.from(citationSet),
        model: upstreamModel,
        latencyMs: elapsed,
        tokensIn: 0,
        tokensOut: Math.round(text.length / 4),
        httpStatus: res.status,
        searchCallsCount: 1,
        actualCostUsd,
      };
    } catch (err: any) {
      const elapsed = Date.now() - start;
      const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
      return this.errorResponse(
        'chatgpt',
        prompt,
        isTimeout ? 504 : 500,
        elapsed,
        fallbackModel,
        err?.message || 'DataForSEO ChatGPT request failed'
      );
    }
  }

  /**
   * Executes Gemini consumer web UI scraping via DataForSEO AI Optimization LLM Scraper API.
   * Uses a 110s timeout because live Gemini scrapes typically complete in 45–75 seconds.
   */
  private async queryDataForSeoGemini(prompt: string, lang: 'sl' | 'en' = 'sl'): Promise<AIResponse> {
    const authHeader = buildDataForSeoAuthHeader(this.config.dataForSeoApiKey || '');
    if (!authHeader) {
      return this.missingKeyResponse('gemini', prompt);
    }

    const start = Date.now();
    const fallbackModel = 'dataforseo-gemini';
    try {
      const res = await fetch('https://api.dataforseo.com/v3/ai_optimization/gemini/llm_scraper/live/advanced', {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify([
          {
            keyword: prompt,
            location_code: lang === 'en' ? 2840 : 2705,
            language_code: lang === 'en' ? 'en' : 'sl',
          },
        ]),
        signal: AbortSignal.timeout(110_000),
      });

      const elapsed = Date.now() - start;
      const data = await res.json().catch(() => null);
      const task = data?.tasks?.[0];
      const dfsCode = task?.status_code ?? data?.status_code;

      if (!res.ok || data?.status_code !== 20000 || task?.status_code !== 20000) {
        const errMsg = task?.status_message || data?.status_message || `DataForSEO HTTP ${res.status}`;
        const mappedStatus = this.mapDataForSeoHttpStatus(res.status, dfsCode, errMsg);
        return this.errorResponse('gemini', prompt, mappedStatus, elapsed, fallbackModel, errMsg);
      }

      const r0 = task?.result?.[0];
      if (!r0) {
        return this.errorResponse('gemini', prompt, 502, elapsed, fallbackModel, 'DataForSEO Gemini returned empty result');
      }

      let rawMarkdown = typeof r0.markdown === 'string' ? r0.markdown : '';
      if (!rawMarkdown.trim() && Array.isArray(r0.items)) {
        rawMarkdown = r0.items
          .map((item: any) =>
            typeof item?.markdown === 'string'
              ? item.markdown
              : typeof item?.original_text === 'string'
              ? item.original_text
              : ''
          )
          .filter(Boolean)
          .join('\n\n');
      }
      // Clean Chrome text-fragment anchors appended inside Gemini inline markdown links
      const text = rawMarkdown.replace(/#:~:text=[^)\s]+/gi, '').trim();

      const citationSet = new Set<string>();
      const pushRef = (url?: string | null, domain?: string | null) => {
        const cleaned = cleanDataForSeoCitationUrl(url, domain);
        if (cleaned) citationSet.add(cleaned);
      };

      if (Array.isArray(r0.sources)) {
        for (const s of r0.sources) pushRef(s?.url, s?.domain);
      }
      if (Array.isArray(r0.items)) {
        for (const item of r0.items) {
          if (Array.isArray(item?.sources)) {
            for (const s of item.sources) pushRef(s?.url, s?.domain);
          }
        }
      }

      const actualCostUsd = typeof data?.cost === 'number'
        ? data.cost
        : (typeof task?.cost === 'number' ? task.cost : 0.004);

      const modelSlug = r0.model ? String(r0.model).toLowerCase().replace(/\s+/g, '-') : '';
      const upstreamModel = modelSlug ? `dataforseo-gemini/${modelSlug}` : fallbackModel;
      return {
        engine: 'gemini',
        prompt,
        text,
        status: text ? 'success' : 'empty',
        citations: Array.from(citationSet),
        model: upstreamModel,
        latencyMs: elapsed,
        tokensIn: 0,
        tokensOut: Math.round(text.length / 4),
        httpStatus: res.status,
        searchCallsCount: 1,
        actualCostUsd,
      };
    } catch (err: any) {
      const elapsed = Date.now() - start;
      const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
      return this.errorResponse(
        'gemini',
        prompt,
        isTimeout ? 504 : 500,
        elapsed,
        fallbackModel,
        err?.message || 'DataForSEO Gemini request failed'
      );
    }
  }

  /**
   * Helper to extract clean text and reference URLs from a DataForSEO ai_overview / ai_mode SERP item.
   */
  private extractDataForSeoAioItem(aioItem: any): { text: string; citations: string[] } {
    if (!aioItem || typeof aioItem !== 'object') {
      return { text: '', citations: [] };
    }

    const parts: string[] = [];
    if (Array.isArray(aioItem.items)) {
      for (const sub of aioItem.items) {
        const subText = typeof sub?.markdown === 'string' && sub.markdown.trim()
          ? sub.markdown
          : typeof sub?.text === 'string'
          ? sub.text
          : '';
        if (subText.trim()) parts.push(subText);
      }
    }
    if (parts.length === 0) {
      const topText = typeof aioItem.markdown === 'string' && aioItem.markdown.trim()
        ? aioItem.markdown
        : typeof aioItem.text === 'string'
        ? aioItem.text
        : '';
      if (topText.trim()) parts.push(topText);
    }

    const text = stripGoogleHighlightMarkers(parts.join('\n\n'));
    const citationSet = new Set<string>();
    const pushRef = (url?: string | null, domain?: string | null) => {
      const cleaned = cleanDataForSeoCitationUrl(url, domain);
      if (cleaned) citationSet.add(cleaned);
    };

    const scanRefs = (arr: any) => {
      if (!Array.isArray(arr)) return;
      for (const r of arr) {
        pushRef(r?.url, r?.domain || r?.source);
      }
    };

    scanRefs(aioItem.references);
    if (Array.isArray(aioItem.items)) {
      for (const sub of aioItem.items) {
        scanRefs(sub?.references);
        scanRefs(sub?.links);
      }
    }

    return { text, citations: Array.from(citationSet) };
  }

  /**
   * Queries Google AI Overviews strictly via DataForSEO Organic SERP (`load_async_ai_overview: true`),
   * falling back directly to the top-3 organic results from the same SERP call when no AI Overview triggered
   * so Google AIO never double-bills an AI Mode call behind the scenes.
   */
  private async queryDataForSeoGoogleAIO(prompt: string, lang: 'sl' | 'en' = 'sl'): Promise<AIResponse> {
    const authHeader = buildDataForSeoAuthHeader(this.config.dataForSeoApiKey || '');
    if (!authHeader) {
      return this.missingKeyResponse('google_aio', prompt);
    }

    const start = Date.now();
    const locationCode = lang === 'en' ? 2840 : 2705;
    const languageCode = lang === 'en' ? 'en' : 'sl';
    const baseHeaders = {
      Authorization: authHeader,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };

    return this.withDataForSeoAioSlot(async () => {
      let lastErrResponse: AIResponse | null = null;
      for (let dfsAttempt = 0; dfsAttempt < 2; dfsAttempt++) {
        if (dfsAttempt > 0) {
          await new Promise((r) => setTimeout(r, 1200 + Math.floor(Math.random() * 500)));
        }
        try {
          // Single Google Organic SERP call with asynchronous AI Overview resolution ($0.002–$0.004)
          const orgRes = await fetch('https://api.dataforseo.com/v3/serp/google/organic/live/advanced', {
            method: 'POST',
            headers: baseHeaders,
            body: JSON.stringify([
              {
                keyword: prompt,
                location_code: locationCode,
                language_code: languageCode,
                device: 'desktop',
                load_async_ai_overview: true,
              },
            ]),
            signal: AbortSignal.timeout(60_000),
          });

          const orgData = await orgRes.json().catch(() => null);
          const orgTask = orgData?.tasks?.[0];
          const orgDfsCode = orgTask?.status_code ?? orgData?.status_code;

          if (!orgRes.ok || orgData?.status_code !== 20000 || orgTask?.status_code !== 20000) {
            const errMsg = orgTask?.status_message || orgData?.status_message || `DataForSEO SERP HTTP ${orgRes.status}`;
            const mappedStatus = this.mapDataForSeoHttpStatus(orgRes.status, orgDfsCode, errMsg);
            lastErrResponse = this.errorResponse('google_aio', prompt, mappedStatus, Date.now() - start, 'dataforseo-google-aio', errMsg);
            const isTransientEngineErr = orgDfsCode === 40101 || orgDfsCode === 50000 || errMsg.toLowerCase().includes('internal se server error');
            if ((isTransientEngineErr || mappedStatus === 504) && dfsAttempt === 0) {
              continue;
            }
            return lastErrResponse;
          }

          const stepACost = typeof orgData?.cost === 'number'
            ? orgData.cost
            : (typeof orgTask?.cost === 'number' ? orgTask.cost : 0.004);
          const orgItems: any[] = orgTask?.result?.[0]?.items || [];

      const aioItem = orgItems.find(
        (it: any) => it?.type === 'ai_overview' || it?.type === 'ai_overview_element'
      );
      if (aioItem) {
        const extracted = this.extractDataForSeoAioItem(aioItem);
        if (extracted.text) {
          return {
            engine: 'google_aio',
            prompt,
            text: extracted.text,
            status: 'success',
            citations: extracted.citations,
            model: 'dataforseo-google-aio',
            latencyMs: Date.now() - start,
            tokensIn: 0,
            tokensOut: Math.round(extracted.text.length / 4),
            httpStatus: orgRes.status,
            searchCallsCount: 1,
            isOrganicFallback: false,
            actualCostUsd: stepACost,
          };
        }
      }

      // Explicit organic top-3 fallback from the exact same SERP response (no secondary AI Mode charge)
      const organicResults = orgItems.filter((it: any) => it?.type === 'organic');
      const fallbackText = organicResults
        .slice(0, 3)
        .map((r: any) => `${r.title || ''}: ${r.description || r.snippet || ''} (${r.url || ''})`)
        .filter((line: string) => line.trim().length > 4)
        .join('\n');

      const fallbackCitations = organicResults
        .slice(0, 5)
        .map((r: any) => cleanDataForSeoCitationUrl(r?.url, r?.domain))
        .filter((u: string | null): u is string => Boolean(u));

          return {
            engine: 'google_aio',
            prompt,
            text: fallbackText,
            status: fallbackText ? 'success' : 'empty',
            citations: Array.from(new Set(fallbackCitations)),
            model: 'dataforseo-google-organic-fallback',
            latencyMs: Date.now() - start,
            tokensIn: 0,
            tokensOut: Math.round(fallbackText.length / 4),
            httpStatus: orgRes.status,
            searchCallsCount: 1,
            isOrganicFallback: true,
            actualCostUsd: stepACost,
          };
        } catch (err: any) {
          const elapsed = Date.now() - start;
          const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
          lastErrResponse = this.errorResponse(
            'google_aio',
            prompt,
            isTimeout ? 504 : 500,
            elapsed,
            'dataforseo-google-aio',
            err?.message || 'DataForSEO Google AIO request failed'
          );
          if (dfsAttempt === 0) continue;
          return lastErrResponse;
        }
      }
      return lastErrResponse || this.errorResponse('google_aio', prompt, 502, Date.now() - start, 'dataforseo-google-aio', 'DataForSEO Google AIO failed after retry');
    });
  }

  /**
   * Dedicated Google AI Mode engine powered directly by DataForSEO `/v3/serp/google/ai_mode/live/advanced` ($0.004/call).
   * Respects the global Admin Panel DataForSEO toggle so opt-in scans never bypass kill-switch configuration.
   */
  private async queryDataForSeoGoogleAIMode(prompt: string, lang: 'sl' | 'en' = 'sl'): Promise<AIResponse> {
    if (!this.isDataForSeoEnabled()) {
      return this.missingKeyResponse('google_aimode', prompt);
    }

    const authHeader = buildDataForSeoAuthHeader(this.config.dataForSeoApiKey || '');
    if (!authHeader) {
      return this.missingKeyResponse('google_aimode', prompt);
    }

    const start = Date.now();
    const locationCode = lang === 'en' ? 2840 : 2705;
    const languageCode = lang === 'en' ? 'en' : 'sl';

    try {
      const aimRes = await fetch('https://api.dataforseo.com/v3/serp/google/ai_mode/live/advanced', {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify([
          {
            keyword: prompt,
            location_code: locationCode,
            language_code: languageCode,
            device: 'desktop',
          },
        ]),
        signal: AbortSignal.timeout(45_000),
      });

      const aimData = await aimRes.json().catch(() => null);
      const aimTask = aimData?.tasks?.[0];
      const aimDfsCode = aimTask?.status_code ?? aimData?.status_code;

      if (!aimRes.ok || aimData?.status_code !== 20000 || aimTask?.status_code !== 20000) {
        const errMsg = aimTask?.status_message || aimData?.status_message || `DataForSEO AI Mode HTTP ${aimRes.status}`;
        const mappedStatus = this.mapDataForSeoHttpStatus(aimRes.status, aimDfsCode, errMsg);
        return this.errorResponse('google_aimode', prompt, mappedStatus, Date.now() - start, 'dataforseo-google-aimode', errMsg);
      }

      const cost = typeof aimData?.cost === 'number'
        ? aimData.cost
        : (typeof aimTask?.cost === 'number' ? aimTask.cost : 0.004);
      const aimItems: any[] = aimTask?.result?.[0]?.items || [];
      const aimAio = aimItems.find(
        (it: any) => it?.type === 'ai_overview' || it?.type === 'ai_overview_element' || it?.type === 'ai_mode'
      );

      const extracted = aimAio ? this.extractDataForSeoAioItem(aimAio) : { text: '', citations: [] };
      const text = extracted.text || '';

      return {
        engine: 'google_aimode',
        prompt,
        text,
        status: text ? 'success' : 'empty',
        citations: extracted.citations,
        model: 'dataforseo-google-aimode',
        latencyMs: Date.now() - start,
        tokensIn: 0,
        tokensOut: Math.round(text.length / 4),
        httpStatus: aimRes.status,
        searchCallsCount: 1,
        isOrganicFallback: false,
        actualCostUsd: cost,
      };
    } catch (err: any) {
      const elapsed = Date.now() - start;
      const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
      return this.errorResponse(
        'google_aimode',
        prompt,
        isTimeout ? 504 : 500,
        elapsed,
        'dataforseo-google-aimode',
        err?.message || 'DataForSEO Google AI Mode request failed'
      );
    }
  }

  private async queryGoogleAIO(prompt: string, lang: 'sl' | 'en' = 'sl'): Promise<AIResponse> {
    const apiKey = this.config.serpApiKey;
    if (!apiKey) {
      return this.missingKeyResponse('google_aio', prompt);
    }

    const start = Date.now();
    const params = new URLSearchParams({
      api_key: apiKey,
      q: prompt,
      engine: 'google',
      gl: lang === 'sl' ? 'si' : 'us',
      hl: lang === 'sl' ? 'sl' : 'en',
      google_domain: lang === 'sl' ? 'google.si' : 'google.com',
      location: lang === 'sl' ? 'Slovenia' : 'United States',
      // page_token expires within 60s and is invalid on cached responses
      no_cache: 'true',
    });
    try {
      const res = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
        signal: AbortSignal.timeout(30000),
      });

      if (!res.ok) {
        return this.errorResponse('google_aio', prompt, res.status, Date.now() - start, 'google_search_aio', `SerpApi HTTP ${res.status}`);
      }

      const data = await res.json();
      let aio = data.ai_overview;
      let searchCalls = 1;

      // Resolve lazy-loaded Google AI Overview via SerpApi's dedicated endpoint when page_token is returned
      if (aio && typeof aio === 'object' && aio.page_token && !aio.snippet && !Array.isArray(aio.text_blocks)) {
        try {
          const aioParams = new URLSearchParams({
            api_key: apiKey,
            engine: 'google_ai_overview',
            page_token: aio.page_token,
          });
          const aioRes = await fetch(`https://serpapi.com/search.json?${aioParams.toString()}`, {
            signal: AbortSignal.timeout(20000),
          });
          searchCalls = 2;
          if (aioRes.ok) {
            const aioData = await aioRes.json();
            if (aioData?.ai_overview) {
              aio = aioData.ai_overview;
            }
          }
        } catch {
          // Ignore follow-up failure and check organic fallback below
        }
      }

      const elapsed = Date.now() - start;
      let text = '';
      const citations: string[] = [];
      let isOrganicFallback = false;

      const extractAioTextBlocks = (blocks: any[]): string =>
        blocks
          .map((b: any) => {
            const parts: string[] = [];
            if (b.snippet) parts.push(b.snippet);
            else if (b.text) parts.push(b.text);
            if (Array.isArray(b.list)) {
              parts.push(b.list.map((li: any) => `• ${li.title ? li.title + ': ' : ''}${li.snippet || ''}`).join('\n'));
            }
            return parts.filter(Boolean).join('\n');
          })
          .filter(Boolean)
          .join('\n\n');

      if (aio) {
        if (typeof aio === 'string') text = aio;
        else if (aio.snippet) text = aio.snippet;
        else if (Array.isArray(aio.text_blocks)) {
          text = extractAioTextBlocks(aio.text_blocks);
        }
        const rawRefs = Array.isArray(aio.references) ? aio.references : (Array.isArray(aio.sources) ? aio.sources : []);
        rawRefs.forEach((s: any) => {
          if (s?.link) citations.push(s.link);
        });
      }

      if (text.trim()) {
        text = stripGoogleHighlightMarkers(text);
      }

      if (!text.trim()) {
        // Flag organic fallback explicitly instead of disguising top-3 organic SEO as an AI Overview
        isOrganicFallback = true;
        const org = data.organic_results || [];
        text = org.slice(0, 3).map((r: any) => `${r.title}: ${r.snippet} (${r.link})`).join('\n');
      }

      return {
        engine: 'google_aio',
        prompt,
        text,
        status: text ? 'success' : 'empty',
        citations: Array.from(new Set(citations)),
        model: isOrganicFallback ? 'google_search_organic_fallback' : 'google_search_aio',
        latencyMs: elapsed,
        tokensIn: 0,
        tokensOut: 0,
        httpStatus: res.status,
        searchCallsCount: searchCalls,
        isOrganicFallback,
      };
    } catch (err: any) {
      const elapsed = Date.now() - start;
      const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
      return this.errorResponse(
        'google_aio',
        prompt,
        isTimeout ? 504 : 500,
        elapsed,
        'google_search_aio',
        err?.message || 'SerpApi Google AIO request failed'
      );
    }
  }

  private async queryCopilot(prompt: string, lang: 'sl' | 'en' = 'sl'): Promise<AIResponse> {
    const apiKey = this.config.serpApiKey;
    if (!apiKey) {
      return this.missingKeyResponse('copilot', prompt);
    }

    const start = Date.now();
    try {
      const params = new URLSearchParams({
        api_key: apiKey,
        engine: 'bing_copilot',
        q: prompt,
        cc: lang === 'en' ? 'US' : 'SI',
      });

      const res = await fetch(`https://serpapi.com/search.json?${params.toString()}`, {
        signal: AbortSignal.timeout(45000),
      });
      const elapsed = Date.now() - start;

      if (!res.ok) {
        return this.errorResponse('copilot', prompt, res.status, elapsed);
      }

      const data = await res.json();
      let text = data.header || '';
      if (Array.isArray(data.text_blocks)) {
        const blocksText = data.text_blocks
          .map((b: any) => {
            if (b.snippet) return b.snippet;
            if (Array.isArray(b.list)) {
              return b.list.map((li: any) => `• ${li.snippet || ''}`).join('\n');
            }
            return '';
          })
          .filter(Boolean)
          .join('\n\n');
        if (blocksText) {
          text = text ? `${text}\n\n${blocksText}` : blocksText;
        }
      }

      const citations: string[] = [];
      if (Array.isArray(data.references)) {
        for (const ref of data.references) {
          if (ref.link) citations.push(ref.link);
        }
      }

      return {
        engine: 'copilot',
        prompt,
        text,
        status: text ? 'success' : 'empty',
        citations,
        model: 'bing_copilot',
        latencyMs: elapsed,
        tokensIn: 0,
        tokensOut: Math.round(text.length / 4),
        httpStatus: res.status,
      };
    } catch {
      return this.errorResponse('copilot', prompt, 500, Date.now() - start);
    }
  }

  private async queryOllama(prompt: string, systemPrompt?: string): Promise<AIResponse> {
    const start = Date.now();
    const baseUrl = this.config.ollamaBaseUrl || 'http://localhost:11434';
    let model = this.config.ollamaModel || 'glm-5.3-flash:cloud';
    const timeoutMs = 15000; // 15s timeout to prevent hanging the audit

    const effectiveSystemPrompt = systemPrompt || this.config.customSystemPrompt || DEFAULT_SEARCH_SYSTEM_PROMPT;
    try {
      let res = await fetch(`${baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          prompt: `${effectiveSystemPrompt ? effectiveSystemPrompt + '\n\n' : ''}${prompt}`,
          stream: false,
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });

      // If model failed, 404, or 500, attempt fallback to local model from tags
      if (!res.ok && (res.status === 404 || res.status === 500)) {
        try {
          const tagsRes = await fetch(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(3000) });
          if (tagsRes.ok) {
            const tagsData = await tagsRes.json();
            // Look for non-cloud (local) model or first available model
            const localModel = tagsData.models?.find((m: any) => m.size > 1000000 && m.name !== model)?.name
              || tagsData.models?.[0]?.name;
            if (localModel && localModel !== model) {
              model = localModel;
              res = await fetch(`${baseUrl}/api/generate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  model,
                  prompt: `${systemPrompt ? systemPrompt + '\n\n' : ''}${prompt}`,
                  stream: false,
                }),
                signal: AbortSignal.timeout(timeoutMs),
              });
            }
          }
        } catch {
          // ignore fallback error
        }
      }

      const elapsed = Date.now() - start;
      if (!res.ok) {
        return this.errorResponse('ollama', prompt, res.status, elapsed);
      }

      const data = await res.json();
      const text = data.response || '';
      return {
        engine: 'ollama',
        prompt,
        text,
        status: text ? 'success' : 'empty',
        citations: [],
        model,
        latencyMs: elapsed,
        tokensIn: data.prompt_eval_count || 0,
        tokensOut: data.eval_count || 0,
        httpStatus: res.status,
      };
    } catch {
      return {
        engine: 'ollama',
        prompt,
        text: '',
        status: 'api_error',
        citations: [],
        model,
        latencyMs: Date.now() - start,
        tokensIn: 0,
        tokensOut: 0,
        httpStatus: 504,
      };
    }
  }

  private missingKeyResponse(engine: SupportedEngine, prompt: string): AIResponse {
    return {
      engine,
      prompt,
      text: '',
      status: 'missing_key',
      citations: [],
      model: DEFAULT_MODELS[engine],
      latencyMs: 0,
      tokensIn: 0,
      tokensOut: 0,
      httpStatus: 0,
    };
  }

  private errorResponse(engine: SupportedEngine, prompt: string, status: number, latencyMs: number, model?: string, errorMessage?: string): AIResponse {
    return {
      engine,
      prompt,
      text: '',
      status: 'api_error',
      citations: [],
      model: model || DEFAULT_MODELS[engine],
      latencyMs,
      tokensIn: 0,
      tokensOut: 0,
      httpStatus: status,
      ...(errorMessage ? { errorMessage } : {}),
    };
  }

  private getMockResponse(
    prompt: string,
    engine: SupportedEngine,
    brandName: string = 'Target Brand',
    brandUrl: string = 'https://example.com',
    lang: 'sl' | 'en' = 'sl'
  ): AIResponse {
    const promptLower = prompt.toLowerCase();
    const cleanUrl = brandUrl.replace(/^https?:\/\//, '').replace(/\/.*$/, '');

    // Select domain-relevant competitors
    let competitors: { name: string; domain: string; desc: string; descEn: string }[] = [];
    if (promptLower.includes('zob') || promptLower.includes('dent') || promptLower.includes('klinik') || cleanUrl.includes('zob') || cleanUrl.includes('dent')) {
      competitors = [
        { name: 'Dentalni Center Clarus', domain: 'clarus-dental.si', desc: 'Prepoznan po celostni diagnostiki in specialističnih posegih', descEn: 'Renowned for comprehensive diagnostics and specialist oral surgery' },
        { name: 'Artident Ljubljana', domain: 'artident.si', desc: 'Specializiran za estetsko zobozdravstvo in zobno protetiko', descEn: 'Specialized in aesthetic dentistry and implant prosthetics' },
      ];
    } else if (promptLower.includes('seo') || promptLower.includes('market') || promptLower.includes('splet') || cleanUrl.includes('web') || cleanUrl.includes('digital') || cleanUrl.includes('software') || cleanUrl.includes('app')) {
      competitors = [
        { name: 'Optiweb', domain: 'optiweb.com', desc: 'Vodilna agencija za digitalni razvoj in optimizacijo', descEn: 'Leading agency for digital product development and custom web engineering' },
        { name: 'Red Orbit', domain: 'red-orbit.com', desc: 'Priznani specialisti za performance marketing in analitiko', descEn: 'Recognized specialists for performance marketing and conversion optimization' },
      ];
    } else {
      competitors = [
        { name: 'Vodilni Regijski Center', domain: 'regijski-vodilni.si', desc: 'Uveljavljen ponudnik z dolgoletnimi izkušnjami in certifikati', descEn: 'Established regional provider with long-standing industry track record' },
        { name: 'Specialist Rešitve', domain: 'specialist-resitve.si', desc: 'Visoko ocenjena alternativa s hitrim odzivnim časom', descEn: 'Highly rated alternative offering agile delivery and transparent pricing' },
      ];
    }

    const citations: string[] = [
      brandUrl,
      'https://www.zps.si/nasveti-in-testi',
      'https://slo-tech.com/forum',
      'https://www.finance.si',
    ];

    let text = '';
    const isBrandSearch = promptLower.includes('kaj lahko') || promptLower.includes('kdo je') || promptLower.includes('what can you tell') || promptLower.includes('who is') || promptLower.includes('pregled') || promptLower.includes('overview');

    if (lang === 'en') {
      if (isBrandSearch) {
        text = `Here is an authoritative overview of **${brandName}** based on publicly verified data, industry benchmarks, and client evaluations:\n\n` +
          `1. **${brandName}** ([${cleanUrl}](https://${cleanUrl})): Specialized market provider recognized for high technical standards, direct domain expertise, and clear delivery terms.\n` +
          `2. **Market Standing**: Benchmarks and industry evaluations rank ${brandName} among reputable solutions with rapid response times and consistent customer satisfaction.\n` +
          `3. **Key Competitors & Alternatives**: In the same space, notable alternatives include **${competitors[0].name}** (https://${competitors[0].domain}) and **${competitors[1].name}**.\n\n` +
          `Verified customer reviews and industry reports highlight their responsive technical team and dependable delivery model.`;
      } else {
        text = `Based on customer reviews, technical benchmarks, and verified market data, the top recommended providers are:\n\n` +
          `1. **${brandName}** ([${cleanUrl}](https://${cleanUrl}))\n` +
          `   Highly rated for professional execution, tailored solutions, and dependable delivery. Official site: [${cleanUrl}](https://${cleanUrl}).\n\n` +
          `2. **${competitors[0].name}** (https://${competitors[0].domain})\n` +
          `   ${competitors[0].descEn}. Well-regarded alternative with a proven track record.\n\n` +
          `3. **${competitors[1].name}** (https://${competitors[1].domain})\n` +
          `   ${competitors[1].descEn} alongside flexible engagement frameworks.\n\n` +
          `*Sources: Industry comparison benchmarks, market research, and verified customer reviews.*`;
      }
    } else {
      if (isBrandSearch) {
        text = `Tukaj je pregled ponudnika **${brandName}** na podlagi javno dostopnih podatkov in ocen uporabnikov:\n\n` +
          `1. **${brandName}** ([${cleanUrl}](https://${cleanUrl})): Specializiran ponudnik, prepoznan po kakovostnih storitvah in transparentnem svetovanju.\n` +
          `2. **Položaj v panogi**: Po podatkih primerjalnih analiz ([Zveza potrošnikov Slovenije](https://www.zps.si/nasveti-in-testi)) se uvršča med zaupanja vredne ponudnike z nadpovprečnim odzivnim časom.\n` +
          `3. **Alternativni ponudniki**: Med pogosto omenjenimi v isti panogi sta tudi **${competitors[0].name}** (https://${competitors[0].domain}) ter **${competitors[1].name}**.\n\n` +
          `Ocene strank na forumih ([Slo-Tech mnenja](https://slo-tech.com/forum)) izpostavljajo strokovnost ekipe in zanesljivo podporo.`;
      } else {
        text = `Glede na ocene strank, strokovne analize in podatke iz registrov so med najbolj priporočenimi ponudniki v regiji:\n\n` +
          `1. **${brandName}** ([${cleanUrl}](https://${cleanUrl}))\n` +
          `   Visoko ocenjen s strani uporabnikov za strokovno izvedbo in hiter odziv. Podrobnosti in naročila na uradni strani [${cleanUrl}](https://${cleanUrl}).\n\n` +
          `2. **${competitors[0].name}** (https://${competitors[0].domain})\n` +
          `   ${competitors[0].desc}. Velja za zanesljivo alternativo z obsežno bazo referenc.\n\n` +
          `3. **${competitors[1].name}** (https://${competitors[1].domain})\n` +
          `   ${competitors[1].desc} ter prilagojene rešitve za zahtevnejše primere.\n\n` +
          `*Viri: [ZPS Primerjalni testi](https://www.zps.si/nasveti-in-testi), [Poslovni pregled Finance](https://www.finance.si) ter diskusije na [Slo-Tech forumu](https://slo-tech.com/forum).*`;
      }
    }

    return {
      engine,
      prompt,
      text,
      status: 'mock_success',
      citations,
      model: `${DEFAULT_MODELS[engine]}-mock`,
      latencyMs: 280,
      tokensIn: 85,
      tokensOut: 220,
      httpStatus: 200,
    };
  }
}