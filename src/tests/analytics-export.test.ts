import { describe, it, expect } from 'vitest';
import { exportScanHistoryToCsv, exportObservationsToCsv } from '../lib/analytics/export';
import type { GEOScoreResult } from '../lib/types';

describe('Analytics Export (CSV / Excel)', () => {
  const mockAudit: GEOScoreResult = {
    id: 'audit-test-12345',
    timestamp: '2026-09-27T10:00:00.000Z',
    targetUrl: 'https://primer.si',
    brandName: 'Primer d.o.o.',
    geoScore: 82.4,
    grade: 'B',
    shareOfModel: 75,
    winRate: 50,
    podiumRate: 75,
    citationRate: 75,
    engineCoverage: 100,
    citationQuality: 88,
    technicalGeoScore: 92,
    sourceCitationRate: 60,
    enginesUsed: ['chatgpt', 'perplexity', 'gemini', 'claude'],
    observations: [
      {
        id: 'obs-1',
        promptId: 'p-1',
        promptText: 'Kdo je najboljši ponudnik v Sloveniji?',
        engine: 'chatgpt',
        model: 'gpt-5.6-luna',
        text: 'Priporočamo Primer d.o.o.',
        cited: true,
        position: 1,
        isSourceCitation: true,
        intent: 'commercial',
        competitorsFound: [{ name: 'Tekmec A', position: 2 }],
        citedSources: ['https://primer.si', 'https://ceneje.si'],
        aiJudgeResult: {
          isBrandMentioned: true,
          isBrandRecommended: true,
          brandPosition: 1,
          sentiment: 'positive',
          confidence: 0.95,
          detectionReason: 'Jasno priporočilo',
          competitors: [{ name: 'Tekmec A', position: 2 }],
          citedSources: ['https://primer.si', 'https://ceneje.si'],
          keyHighlights: ['Zmagovalec'],
          evaluationSummary: 'Odlična pozicija',
          isSourceCitation: true,
          citationType: 'mentioned',
        },
      },
    ],
    competitorLeaderboard: [
      { name: 'Tekmec A', shareOfModel: 40, count: 2, positions: [2], bestPosition: 2 },
    ],
    topCitedSources: [
      { domain: 'ceneje.si', count: 4, category: 'comparison_portal' },
    ],
    industry: 'Gradbeništvo',
    metadata: {
      marketCountry: 'Slovenija (sl-SI)',
    },
  };

  it('exports scan history with headers and proper metrics', () => {
    const csv = exportScanHistoryToCsv([mockAudit]);
    expect(csv).toContain('Datum in čas');
    expect(csv).toContain('Primer d.o.o.');
    expect(csv).toContain('primer.si');
    expect(csv).toContain('82');
    expect(csv).toContain('75%');
    expect(csv).toContain('Zmagovalec (#1)');
    expect(csv).toContain('Tekmec A (40%)');
    expect(csv).toContain('ceneje.si (4x)');
    expect(csv).toContain('4 kreditov');
  });

  it('exports granular observations with query level details', () => {
    const obsCsv = exportObservationsToCsv(mockAudit);
    expect(obsCsv).toContain('Poizvedba (Prompt)');
    expect(obsCsv).toContain('Kdo je najboljši ponudnik v Sloveniji?');
    expect(obsCsv).toContain('chatgpt');
    expect(obsCsv).toContain('DA');
    expect(obsCsv).toContain('Tekmec A');
    expect(obsCsv).toContain('https://ceneje.si');
  });
});
