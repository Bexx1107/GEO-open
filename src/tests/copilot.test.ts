import { describe, it, expect } from 'vitest';
import { COPILOT_TOOLS, recordCopilotSpend } from '../lib/copilot/tools';
import { DataStore } from '../lib/db/store';

describe('GEO Copilot Autonomous Agent & Spend Tracking', () => {
  it('defines all required tool calling functions with proper schemas', () => {
    const toolNames = COPILOT_TOOLS.map((t) => t.function.name);
    expect(toolNames).toContain('switch_tab');
    expect(toolNames).toContain('open_optimizer');
    expect(toolNames).toContain('open_ga4_modal');
    expect(toolNames).toContain('highlight_element');
    expect(toolNames).toContain('filter_responses');
    expect(toolNames).toContain('export_tasks');

    // switch_tab schema validation
    const switchTabTool = COPILOT_TOOLS.find((t) => t.function.name === 'switch_tab');
    const tabProp = (switchTabTool?.function.parameters.properties as any)?.tab;
    expect(tabProp?.enum).toEqual([
      'overview',
      'technical',
      'competitors',
      'table',
      'responses',
      'actions',
    ]);
  });

  it('accurately calculates gpt-5.6-luna spending according to 2026 pricing ($0.20 in, $1.20 out)', () => {
    // 10,000 tokens in ($0.002) + 1,000 tokens out ($0.0012) = $0.0032
    const result = recordCopilotSpend({
      model: 'gpt-5.6-luna',
      tokensIn: 10000,
      tokensOut: 1000,
      brandName: 'Test Brand Luna',
      targetUrl: 'https://testluna.si',
    });

    expect(result.totalTokens).toBe(11000);
    expect(result.costUsd).toBeCloseTo(0.0032, 5);
  });

  it('accurately calculates gemini-4-hydrogen spending according to Nov 2026 pricing ($1.50 in, $7.50 out)', () => {
    // 10,000 tokens in ($0.015) + 1,000 tokens out ($0.0075) = $0.0225
    const result = recordCopilotSpend({
      model: 'gemini-4-hydrogen',
      tokensIn: 10000,
      tokensOut: 1000,
      brandName: 'Test Brand Gemini 4 Hydrogen',
      targetUrl: 'https://testgemini4.si',
    });

    expect(result.totalTokens).toBe(11000);
    expect(result.costUsd).toBeCloseTo(0.0225, 5);
  });

  it('accurately calculates gemini-3.8-flash spending according to 2026 pricing ($0.75 in, $3.75 out)', () => {
    // 10,000 tokens in ($0.0075) + 1,000 tokens out ($0.00375) = $0.01125
    const result = recordCopilotSpend({
      model: 'gemini-3.8-flash',
      tokensIn: 10000,
      tokensOut: 1000,
      brandName: 'Test Brand Gemini',
      targetUrl: 'https://testgemini.si',
    });

    expect(result.totalTokens).toBe(11000);
    expect(result.costUsd).toBeCloseTo(0.01125, 5);
  });

  it('accurately calculates gemini-3.6-flash spending according to 2026 pricing ($0.10 in, $0.40 out)', () => {
    // 10,000 tokens in ($0.001) + 1,000 tokens out ($0.0004) = $0.0014
    const result = recordCopilotSpend({
      model: 'gemini-3.6-flash',
      tokensIn: 10000,
      tokensOut: 1000,
      brandName: 'Test Brand Gemini 3.6',
      targetUrl: 'https://testgemini36.si',
    });

    expect(result.totalTokens).toBe(11000);
    expect(result.costUsd).toBeCloseTo(0.0014, 5);
  });

  it('persists copilot spend records to DataStore and updates spending analytics', async () => {
    const analyticsBefore = await DataStore.getSpendingAnalytics();
    const prevCost = analyticsBefore.allTimeCostUsd;

    const spendResult = recordCopilotSpend({
      model: 'gpt-5.6-luna',
      tokensIn: 5000,
      tokensOut: 500,
      brandName: 'DataStore Brand',
      targetUrl: 'https://datastore-test.si',
    });
    if (spendResult.promise) {
      await spendResult.promise;
    }

    const analyticsAfter = await DataStore.getSpendingAnalytics();
    expect(analyticsAfter.allTimeCostUsd).toBeGreaterThan(prevCost);
  });
});
