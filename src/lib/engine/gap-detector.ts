import { CategoryKey, CategoryScores, GapItem } from '../types';
import { BENCHMARK_SCORES } from './category-analyzer';

export interface GapDetectionContext {
  competitorCount?: number;
  topCompetitorShare?: number;
  industry?: string;
}

export class GapDetector {
  static detect(categoryScores: CategoryScores, context?: GapDetectionContext): GapItem[] {
    const gaps: GapItem[] = [];
    const ind = (context?.industry || '').toLowerCase();

    // Calibration factor based on competitive pressure
    const compMultiplier =
      context?.topCompetitorShare && context.topCompetitorShare > 25 ? 1.08 : 1.0;

    (Object.keys(BENCHMARK_SCORES) as CategoryKey[]).forEach((cat) => {
      const current = categoryScores[cat] ?? 50.0;
      let baseBench = BENCHMARK_SCORES[cat] || 60;

      // Adjust category benchmarks based on industry niche expectations
      if (
        ind.includes('trgovin') ||
        ind.includes('retail') ||
        ind.includes('shop') ||
        ind.includes('e-commerce') ||
        ind.includes('pohištvo') ||
        ind.includes('elektronik')
      ) {
        if (cat === 'citability' || cat === 'statistical_evidence' || cat === 'direct_answer') {
          baseBench = Math.min(95, baseBench + 7);
        }
      } else if (
        ind.includes('agencij') ||
        ind.includes('b2b') ||
        ind.includes('razvoj') ||
        ind.includes('odvetni') ||
        ind.includes('svetovanj') ||
        ind.includes('consulting')
      ) {
        if (cat === 'trust_authority' || cat === 'source_attribution' || cat === 'content_depth') {
          baseBench = Math.min(95, baseBench + 7);
        }
      }

      const bench = Math.round(Math.min(98, baseBench * compMultiplier) * 10) / 10;

      if (current < bench) {
        const gapSize = Math.round((bench - current) * 10) / 10;
        gaps.push({
          category: cat,
          currentScore: current,
          benchmarkScore: bench,
          gapSize,
          potentialImpact: gapSize > 25 ? 'high' : gapSize > 12 ? 'medium' : 'low',
        });
      }
    });

    gaps.sort((a, b) => b.gapSize - a.gapSize);
    return gaps;
  }
}