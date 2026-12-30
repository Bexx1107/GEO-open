import { SupportedEngine } from '../types';

export interface ModelPricing {
  inputPerMillion: number;
  outputPerMillion: number;
  perSearchFee?: number;
}

export const PRICING_CATALOG: Record<string, ModelPricing> = {
  // OpenAI 2026 Models (Responses web_search fee $10/1k calls billed per executed search)
  'gpt-6.2-astra': { inputPerMillion: 8.0, outputPerMillion: 40.0 },
  'gpt-6.2-sol': { inputPerMillion: 2.0, outputPerMillion: 10.0 },
  'gpt-6.1-terra': { inputPerMillion: 1.0, outputPerMillion: 5.0 },
  'gpt-6-astra': { inputPerMillion: 10.0, outputPerMillion: 50.0 },
  'gpt-6-luna': { inputPerMillion: 0.10, outputPerMillion: 0.50 },
  'gpt-5.6-sol': { inputPerMillion: 4.0, outputPerMillion: 20.0 },
  'gpt-5.6-terra': { inputPerMillion: 2.0, outputPerMillion: 12.0 },
  'gpt-5.6-luna': { inputPerMillion: 0.20, outputPerMillion: 1.20 },
  'gpt-5.5-pro': { inputPerMillion: 2.5, outputPerMillion: 10.0 },
  'gpt-5.5': { inputPerMillion: 2.0, outputPerMillion: 8.0 },
  'gpt-5.4-pro': { inputPerMillion: 2.5, outputPerMillion: 10.0 },
  'gpt-5.4': { inputPerMillion: 1.5, outputPerMillion: 6.0 },
  'gpt-5.4-mini': { inputPerMillion: 0.15, outputPerMillion: 0.6 },
  'gpt-5.2-pro': { inputPerMillion: 2.5, outputPerMillion: 10.0 },
  'gpt-5.2': { inputPerMillion: 1.5, outputPerMillion: 6.0 },
  'gpt-5.1': { inputPerMillion: 1.5, outputPerMillion: 6.0 },
  'gpt-5': { inputPerMillion: 2.0, outputPerMillion: 8.0 },
  'gpt-4.1': { inputPerMillion: 1.5, outputPerMillion: 6.0 },
  'gpt-4.1-mini': { inputPerMillion: 0.15, outputPerMillion: 0.6 },
  'gpt-4o': { inputPerMillion: 2.5, outputPerMillion: 10.0 },
  'gpt-4o-mini': { inputPerMillion: 0.15, outputPerMillion: 0.6 },
  'o3': { inputPerMillion: 10.0, outputPerMillion: 40.0 },
  'o3-mini': { inputPerMillion: 1.1, outputPerMillion: 4.4 },
  'o1': { inputPerMillion: 15.0, outputPerMillion: 60.0 },

  // Anthropic Claude Models (Web Search server tool $10/1k searches when enabled)
  'claude-opus-5-5': { inputPerMillion: 4.0, outputPerMillion: 20.0 },
  'claude-sonnet-5-5': { inputPerMillion: 2.0, outputPerMillion: 10.0 },
  'claude-haiku-5-5': { inputPerMillion: 0.10, outputPerMillion: 0.50 },
  'claude-fable-5-1': { inputPerMillion: 10.0, outputPerMillion: 50.0 },
  'claude-fable-5': { inputPerMillion: 8.0, outputPerMillion: 40.0 },
  'claude-opus-5': { inputPerMillion: 15.0, outputPerMillion: 75.0 },
  'claude-sonnet-5': { inputPerMillion: 3.0, outputPerMillion: 15.0 },
  'claude-opus-4-8': { inputPerMillion: 15.0, outputPerMillion: 75.0 },
  'claude-opus-4-7': { inputPerMillion: 15.0, outputPerMillion: 75.0 },
  'claude-sonnet-4-6': { inputPerMillion: 3.0, outputPerMillion: 15.0 },
  'claude-3-7-sonnet': { inputPerMillion: 3.0, outputPerMillion: 15.0 },
  'claude-3-5-sonnet': { inputPerMillion: 3.0, outputPerMillion: 15.0 },
  'claude-3-5-haiku': { inputPerMillion: 0.8, outputPerMillion: 4.0 },

  // Google Gemini Models (Grounding with Google Search $14/1k queries executed past 5k/mo free tier)
  'gemini-4-carbon': { inputPerMillion: 2.0, outputPerMillion: 10.0, perSearchFee: 0.014 },
  'gemini-4-argon': { inputPerMillion: 2.0, outputPerMillion: 10.0, perSearchFee: 0.014 },
  'gemini-4-hydrogen': { inputPerMillion: 1.5, outputPerMillion: 7.5, perSearchFee: 0.014 },
  'gemini-3.8-flash': { inputPerMillion: 0.75, outputPerMillion: 3.75, perSearchFee: 0.014 },
  'gemini-3.7-flash': { inputPerMillion: 0.75, outputPerMillion: 3.75, perSearchFee: 0.014 },
  'gemini-3.6-flash': { inputPerMillion: 0.10, outputPerMillion: 0.40, perSearchFee: 0.014 },
  'gemini-3.5-flash': { inputPerMillion: 0.30, outputPerMillion: 2.50, perSearchFee: 0.014 },
  'gemini-3.5-flash-lite': { inputPerMillion: 0.30, outputPerMillion: 2.50, perSearchFee: 0.014 },
  'gemini-3.1-flash-lite': { inputPerMillion: 0.25, outputPerMillion: 1.50, perSearchFee: 0.014 },
  'gemini-3.1-pro-preview': { inputPerMillion: 1.25, outputPerMillion: 5.0, perSearchFee: 0.000035 },
  'gemini-2.5-pro': { inputPerMillion: 1.25, outputPerMillion: 5.0, perSearchFee: 0.000035 },
  'gemini-2.5-flash': { inputPerMillion: 0.1, outputPerMillion: 0.4, perSearchFee: 0.000035 },
  'gemini-2.0-flash': { inputPerMillion: 0.1, outputPerMillion: 0.4, perSearchFee: 0.000035 },

  // Perplexity Sonar Models
  'sonar-pro': { inputPerMillion: 3.0, outputPerMillion: 15.0, perSearchFee: 0.005 },
  'sonar-reasoning-pro': { inputPerMillion: 2.0, outputPerMillion: 8.0, perSearchFee: 0.005 },
  'sonar-deep-research': { inputPerMillion: 5.0, outputPerMillion: 25.0, perSearchFee: 0.01 },
  'sonar': { inputPerMillion: 1.0, outputPerMillion: 1.0, perSearchFee: 0.005 },

  // DataForSEO Live Scrapers & SERP AIO/AI Mode (flat per-task provider pricing)
  'dataforseo-chatgpt': { inputPerMillion: 0, outputPerMillion: 0, perSearchFee: 0.004 },
  'dataforseo-gemini': { inputPerMillion: 0, outputPerMillion: 0, perSearchFee: 0.004 },
  'dataforseo-google-aio': { inputPerMillion: 0, outputPerMillion: 0, perSearchFee: 0.004 },
  'dataforseo-google-aimode': { inputPerMillion: 0, outputPerMillion: 0, perSearchFee: 0.004 },

  // SerpApi Microsoft Copilot (Starter tier $25 / 1,000 searches = $0.025/search)
  'bing_copilot': { inputPerMillion: 0, outputPerMillion: 0, perSearchFee: 0.025 },
  'copilot-search': { inputPerMillion: 0, outputPerMillion: 0, perSearchFee: 0.025 },

  // Ollama (Local & Cloud models)
  'glm-5.3-flash:cloud': { inputPerMillion: 0, outputPerMillion: 0 },
  'kimi-k3:cloud': { inputPerMillion: 0, outputPerMillion: 0 },
  'glm-5.3:cloud': { inputPerMillion: 0, outputPerMillion: 0 },
  'deepseek-v4-flash:cloud': { inputPerMillion: 0, outputPerMillion: 0 },
  'ornith-1.5:9b': { inputPerMillion: 0, outputPerMillion: 0 },
  'llama-3.3:70b': { inputPerMillion: 0, outputPerMillion: 0 },
  'llama-4-scout:cloud': { inputPerMillion: 0, outputPerMillion: 0 },
  'muse-spark-1-3': { inputPerMillion: 0, outputPerMillion: 0 },
  'llama-4-scout': { inputPerMillion: 0, outputPerMillion: 0 },
  'llama-4-maverick': { inputPerMillion: 0, outputPerMillion: 0 },
  'llama3.3': { inputPerMillion: 0, outputPerMillion: 0 },
  'deepseek-r1': { inputPerMillion: 0, outputPerMillion: 0 },
};

export const DEFAULT_ENGINE_PRICING: Record<SupportedEngine, ModelPricing> = {
  chatgpt: { inputPerMillion: 0.10, outputPerMillion: 0.50 },
  claude: { inputPerMillion: 2.0, outputPerMillion: 10.0 },
  gemini: { inputPerMillion: 0.25, outputPerMillion: 1.50, perSearchFee: 0.014 },
  perplexity: { inputPerMillion: 1.0, outputPerMillion: 1.0, perSearchFee: 0.005 },
  copilot: { inputPerMillion: 0, outputPerMillion: 0, perSearchFee: 0.025 },
  google_aio: { inputPerMillion: 0, outputPerMillion: 0, perSearchFee: 0.01 },
  google_aimode: { inputPerMillion: 0, outputPerMillion: 0, perSearchFee: 0.004 },
  ollama: { inputPerMillion: 0, outputPerMillion: 0 },
};

export function calculateCallCost(
  engine: string,
  model: string,
  tokensIn: number,
  tokensOut: number,
  isMock: boolean = false,
  searchCallsExecuted: number = 0,
  actualCostUsd?: number
): number {
  if (isMock || engine === 'ollama') {
    return 0;
  }

  if (engine === 'firecrawl') {
    return 0.005; // 1 scrape credit standard fee ($0.005)
  }

  // Exact upstream cost returned by DataForSEO or other flat-fee providers takes precedence
  if (typeof actualCostUsd === 'number' && Number.isFinite(actualCostUsd) && actualCostUsd >= 0) {
    return actualCostUsd;
  }

  // Fallback for DataForSEO calls if telemetry/caller did not pass explicit actualCostUsd
  if (typeof model === 'string' && model.startsWith('dataforseo-')) {
    return 0.004 * Math.max(1, searchCallsExecuted || 1);
  }

  const pricing = PRICING_CATALOG[model] || (DEFAULT_ENGINE_PRICING as Record<string, ModelPricing>)[engine] || {
    inputPerMillion: 0.15,
    outputPerMillion: 0.60,
  };

  const inputCost = (tokensIn / 1_000_000) * pricing.inputPerMillion;
  const outputCost = (tokensOut / 1_000_000) * pricing.outputPerMillion;

  // Live search fees ($10/1k for OpenAI Responses web_search & Anthropic web_search when executed;
  // Google Search grounding scales per executed sub-query; SerpApi scales on 2-step AIO resolution).
  let searchCost = 0;
  if (engine !== 'ai_judge') {
    if (searchCallsExecuted > 0) {
      if (engine === 'chatgpt' || engine === 'claude') {
        searchCost = searchCallsExecuted * 0.01;
      } else {
        searchCost = searchCallsExecuted * (pricing.perSearchFee || 0.01);
      }
    } else {
      searchCost = pricing.perSearchFee || 0;
    }
  }

  return inputCost + outputCost + searchCost;
}

export interface CheckupEstimate {
  isMock: boolean;
  queriesCount: number;
  totalCalls: number;
  estMinUsd: number;
  estMaxUsd: number;
  formattedEstimate: string;
  perQueryFormatted: string;
  details: {
    engine: SupportedEngine;
    model: string;
    queriesCount: number;
    estCostUsd: number;
  }[];
}

export function estimateCheckupCost(params: {
  engines: SupportedEngine[];
  queriesCount: number;
  isMock: boolean;
  configuredModels?: Partial<Record<SupportedEngine, string>>;
}): CheckupEstimate {
  const { engines, queriesCount, isMock, configuredModels = {} } = params;

  if (isMock) {
    return {
      isMock: true,
      queriesCount,
      totalCalls: engines.length * queriesCount,
      estMinUsd: 0,
      estMaxUsd: 0,
      formattedEstimate: '$0.00 (Brezplačna simulacija)',
      perQueryFormatted: '$0.00',
      details: engines.map((e) => ({
        engine: e,
        model: configuredModels[e] || 'simulacija',
        queriesCount,
        estCostUsd: 0,
      })),
    };
  }

  const avgTokensIn = 450;
  const avgTokensOut = 400;

  let totalEstMin = 0;
  let totalEstMax = 0;

  const details = engines.map((engine) => {
    const model = configuredModels[engine] || getFallbackModelForEngine(engine);
    const pricing = PRICING_CATALOG[model] || DEFAULT_ENGINE_PRICING[engine];
    // Responses API web_search & Claude web_search carry $0.01 per executed search call
    const liveSearchEstimate =
      pricing.perSearchFee !== undefined
        ? pricing.perSearchFee
        : (engine === 'chatgpt' || engine === 'claude' ? 0.01 : 0);

    const callMin =
      ((avgTokensIn * 0.8) / 1_000_000) * pricing.inputPerMillion +
      ((avgTokensOut * 0.8) / 1_000_000) * pricing.outputPerMillion +
      liveSearchEstimate;

    const callMax =
      ((avgTokensIn * 1.3) / 1_000_000) * pricing.inputPerMillion +
      ((avgTokensOut * 1.3) / 1_000_000) * pricing.outputPerMillion +
      liveSearchEstimate;

    const engineMin = callMin * queriesCount;
    const engineMax = callMax * queriesCount;

    totalEstMin += engineMin;
    totalEstMax += engineMax;

    return {
      engine,
      model,
      queriesCount,
      estCostUsd: (engineMin + engineMax) / 2,
    };
  });

  const totalCalls = engines.length * queriesCount;
  const avgTotal = (totalEstMin + totalEstMax) / 2;
  const perQuery = queriesCount > 0 ? avgTotal / queriesCount : 0;

  const formattedEstimate = `~$${totalEstMin.toFixed(3)} – $${totalEstMax.toFixed(3)}`;
  const perQueryFormatted = `~$${perQuery.toFixed(3)}/poizvedbo`;

  return {
    isMock: false,
    queriesCount,
    totalCalls,
    estMinUsd: totalEstMin,
    estMaxUsd: totalEstMax,
    formattedEstimate,
    perQueryFormatted,
    details,
  };
}

function getFallbackModelForEngine(engine: SupportedEngine): string {
  switch (engine) {
    case 'chatgpt':
      return 'gpt-6-luna';
    case 'claude':
      return 'claude-sonnet-5-5';
    case 'gemini':
      return 'gemini-3.1-flash-lite';
    case 'perplexity':
      return 'sonar';
    case 'copilot':
      return 'copilot-search';
    case 'google_aio':
      return 'google_search_aio';
    case 'google_aimode':
      return 'dataforseo-google-aimode';
    case 'ollama':
      return 'glm-5.3-flash:cloud';
    default:
      return 'generic';
  }
}

export function formatUsd(amount: number): string {
  if (amount === 0) return '$0.00';
  if (amount < 0.01) return `$${amount.toFixed(4)}`;
  return `$${amount.toFixed(3)}`;
}

export function formatModelPriceTag(modelId: string, engine?: SupportedEngine): string {
  if (engine === 'ollama' || modelId.includes(':cloud') || modelId.includes(':local')) {
    return 'Vključeno v paket';
  }
  const pricing = PRICING_CATALOG[modelId] || (engine ? DEFAULT_ENGINE_PRICING[engine] : undefined);
  if (!pricing) {
    return '';
  }
  if (pricing.inputPerMillion === 0 && pricing.outputPerMillion === 0) {
    return 'Vključeno v paket';
  }

  const inPrice = `$${pricing.inputPerMillion.toFixed(pricing.inputPerMillion < 1 ? 2 : 1)}`;
  const outPrice = `$${pricing.outputPerMillion.toFixed(pricing.outputPerMillion < 1 ? 2 : 1)}`;
  const searchPart = pricing.perSearchFee ? ` + $${pricing.perSearchFee}/iskanje` : '';

  return `~$${pricing.inputPerMillion < 1 ? pricing.inputPerMillion.toFixed(2) : pricing.inputPerMillion.toFixed(1)}/1M${searchPart}`;
}
