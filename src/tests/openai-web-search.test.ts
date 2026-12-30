import { describe, it, expect } from 'vitest';
import { AIOrchestrator } from '../lib/engine/orchestrator';
import { DataStore } from '../lib/db/store';

describe('OpenAI Native Web Search Integration', () => {
  it('queries OpenAI with native web search and returns live results with citations', async () => {
    const isLive = process.env.RUN_LIVE_TESTS === 'true';
    if (!isLive) {
      const orchestrator = new AIOrchestrator({
        forceMock: true,
      });

      const response = await orchestrator.query(
        'Kje v Ljubljani je trgovina Used Products Ljubljana in kaj ponujajo?',
        'chatgpt',
        { responseLanguage: 'sl' }
      );

      expect(['success', 'mock_success']).toContain(response.status);
      expect(response.text.length).toBeGreaterThan(20);
      expect(response.engine).toBe('chatgpt');
      return;
    }

    const settings = await DataStore.getSettings();
    if (!settings.openaiApiKey) {
      console.log('Skipping live test: No OpenAI API key configured');
      return;
    }

    const orchestrator = new AIOrchestrator({
      openaiApiKey: settings.openaiApiKey,
      openaiModel: 'gpt-4o-mini',
      forceMock: false,
    });

    const response = await orchestrator.query(
      'Kje v Ljubljani je trgovina Used Products Ljubljana in kaj ponujajo?',
      'chatgpt',
      { responseLanguage: 'sl' }
    );

    expect(response.status).toBe('success');
    expect(response.text.length).toBeGreaterThan(50);
    expect(response.citations.length).toBeGreaterThan(0);
    expect(response.text.toLowerCase()).toContain('ljubljan');
    console.log('Returned model:', response.model);
    console.log('Citations count:', response.citations.length);
    console.log('Sample citation:', response.citations[0]);
    console.log('Tokens in/out:', response.tokensIn, response.tokensOut);
  }, 45000);
});
