import { describe, it, expect } from 'vitest';
import { GapDetector } from '../lib/engine/gap-detector';
import { CategoryScores } from '../lib/types';

describe('Dynamic GapDetector', () => {
  const scores: CategoryScores = {
    direct_answer: 60,
    statistical_evidence: 55,
    source_attribution: 45,
    llms_txt_readiness: 20,
    geo_content_opt: 60,
    ai_native_features: 40,
    citability: 50,
    answer_readiness: 60,
    content_depth: 60,
    crawlability: 80,
    understandability: 70,
    trust_authority: 45,
    performance: 75,
    freshness: 70,
    competitive_geo: 50,
    intl_ai_ecosystem: 50,
  };

  it('detects standard gaps when no context is provided', () => {
    const gaps = GapDetector.detect(scores);
    expect(gaps.length).toBeGreaterThan(0);
    expect(gaps[0].gapSize).toBeGreaterThan(0);
  });

  it('elevates expectations and gap sizes under heavy competitor pressure', () => {
    const standardGaps = GapDetector.detect(scores);
    const competitiveGaps = GapDetector.detect(scores, {
      topCompetitorShare: 45,
      competitorCount: 5,
      industry: 'Trgovina z zabavno elektroniko',
    });

    const standardDirect = standardGaps.find((g) => g.category === 'direct_answer');
    const competitiveDirect = competitiveGaps.find((g) => g.category === 'direct_answer');

    expect(competitiveDirect).toBeDefined();
    if (standardDirect && competitiveDirect) {
      expect(competitiveDirect.benchmarkScore).toBeGreaterThanOrEqual(standardDirect.benchmarkScore);
      expect(competitiveDirect.gapSize).toBeGreaterThanOrEqual(standardDirect.gapSize);
    }
  });

  it('adjusts benchmarks for B2B industry', () => {
    const b2bGaps = GapDetector.detect(scores, {
      industry: 'B2B Digitalna agencija in svetovanje',
      competitorCount: 3,
    });

    const trustGap = b2bGaps.find((g) => g.category === 'trust_authority');
    expect(trustGap).toBeDefined();
    expect(trustGap?.benchmarkScore).toBeGreaterThan(60);
  });
});
