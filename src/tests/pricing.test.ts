import { describe, it, expect } from 'vitest';
import { calculateCallCost, estimateCheckupCost, formatUsd } from '../lib/engine/pricing';

describe('Pricing Engine & Spend Tracking', () => {
  it('correctly calculates simulation cost as $0.00', () => {
    const cost = calculateCallCost('chatgpt', 'gpt-6-astra', 500, 400, true);
    expect(cost).toBe(0);
  });

  it('correctly calculates real API cost for OpenAI gpt-6-astra', () => {
    // gpt-6-astra: $10.00/1M in, $50.00/1M out
    // 1000 in = $0.010, 1000 out = $0.050 => total = $0.060
    const cost = calculateCallCost('chatgpt', 'gpt-6-astra', 1000, 1000, false);
    expect(cost).toBeCloseTo(0.06, 4);
  });

  it('correctly calculates firecrawl scrape flat fee', () => {
    const cost = calculateCallCost('firecrawl', 'firecrawl-v1-scrape', 0, 0, false);
    expect(cost).toBe(0.005);
  });

  it('correctly includes search fee for Perplexity Sonar', () => {
    // sonar-pro: $3/1M in, $15/1M out + $0.005 search fee
    const cost = calculateCallCost('perplexity', 'sonar-pro', 1000, 1000, false);
    // 0.003 + 0.015 + 0.005 = 0.023
    expect(cost).toBeCloseTo(0.023, 4);
  });

  it('estimates checkup cost correctly for simulation vs real API', () => {
    const mockEstimate = estimateCheckupCost({
      engines: ['chatgpt', 'gemini', 'perplexity', 'claude'],
      queriesCount: 4,
      isMock: true,
    });
    expect(mockEstimate.estMinUsd).toBe(0);
    expect(mockEstimate.formattedEstimate).toContain('$0.00');

    const liveEstimate = estimateCheckupCost({
      engines: ['chatgpt', 'gemini', 'perplexity', 'claude'],
      queriesCount: 4,
      isMock: false,
      configuredModels: {
        chatgpt: 'gpt-6-astra',
        gemini: 'gemini-4-hydrogen',
        perplexity: 'sonar-pro',
        claude: 'claude-fable-5-1',
      },
    });
    expect(liveEstimate.estMinUsd).toBeGreaterThan(0.01);
    expect(liveEstimate.estMaxUsd).toBeLessThan(0.6);
    expect(liveEstimate.totalCalls).toBe(16);
  });

  it('formats USD values properly', () => {
    expect(formatUsd(0)).toBe('$0.00');
    expect(formatUsd(0.025)).toBe('$0.025');
  });

  it('bills OpenAI/Claude web_search and Gemini multi-query grounding when searchCallsExecuted > 0', () => {
    // gpt-6-luna ($0.10/$0.50 per 1M) + 1 web_search call ($0.01) => 0.0001 + 0.0005 + 0.01 = 0.0106
    expect(calculateCallCost('chatgpt', 'gpt-6-luna', 1000, 1000, false, 1)).toBeCloseTo(0.0106, 5);
    // claude-sonnet-5-5 ($2/$10 per 1M) + 1 web_search call ($0.01) => 0.002 + 0.010 + 0.010 = 0.022
    expect(calculateCallCost('claude', 'claude-sonnet-5-5', 1000, 1000, false, 1)).toBeCloseTo(0.022, 5);
    // gemini-4-carbon ($2/$10 per 1M) + 2 sub-queries ($0.014 * 2) => 0.002 + 0.010 + 0.028 = 0.040
    expect(calculateCallCost('gemini', 'gemini-4-carbon', 1000, 1000, false, 2)).toBeCloseTo(0.04, 5);
  });

  it('prices Microsoft Copilot at real SerpApi Starter $0.025/search and Google AI Mode at $0.004/search', () => {
    expect(calculateCallCost('copilot', 'bing_copilot', 0, 400, false, 1)).toBeCloseTo(0.025, 6);
    expect(calculateCallCost('copilot', 'copilot-search', 0, 400, false, 1)).toBeCloseTo(0.025, 6);
    expect(calculateCallCost('google_aimode', 'dataforseo-google-aimode', 0, 400, false, 1)).toBeCloseTo(0.004, 6);

    // Pre-scan estimator for default 4 engines across 15 queries with DataForSEO + SerpApi Copilot
    const default4Estimate = estimateCheckupCost({
      engines: ['gemini', 'chatgpt', 'perplexity', 'copilot'],
      queriesCount: 15,
      isMock: false,
      configuredModels: {
        gemini: 'dataforseo-gemini',
        chatgpt: 'dataforseo-chatgpt',
        perplexity: 'sonar',
        copilot: 'bing_copilot',
      },
    });
    expect(default4Estimate.estMinUsd).toBeGreaterThan(0.55);
    expect(default4Estimate.estMaxUsd).toBeLessThan(0.65);
    expect(default4Estimate.totalCalls).toBe(60);
  });
});
