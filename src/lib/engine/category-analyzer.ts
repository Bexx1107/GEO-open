import { CategoryKey, CategoryScores, CrawlResult, CategoryInfo } from '../types';
import { getLocale } from '../locales';

export const BENCHMARK_SCORES: Record<CategoryKey, number> = {
  direct_answer: 65.0,
  statistical_evidence: 55.0,
  source_attribution: 50.0,
  llms_txt_readiness: 75.0,
  geo_content_opt: 75.0,
  ai_native_features: 70.0,
  citability: 70.0,
  answer_readiness: 75.0,
  content_depth: 75.0,
  crawlability: 85.0,
  understandability: 80.0,
  trust_authority: 70.0,
  performance: 85.0,
  freshness: 80.0,
  competitive_geo: 65.0,
  intl_ai_ecosystem: 60.0,
};

export const CATEGORY_WEIGHTS: Record<CategoryKey, number> = {
  direct_answer: 0.10,
  statistical_evidence: 0.08,
  source_attribution: 0.07,
  llms_txt_readiness: 0.06,
  geo_content_opt: 0.09,
  ai_native_features: 0.07,
  citability: 0.07,
  answer_readiness: 0.06,
  content_depth: 0.06,
  crawlability: 0.06,
  understandability: 0.05,
  trust_authority: 0.05,
  performance: 0.05,
  freshness: 0.04,
  competitive_geo: 0.04,
  intl_ai_ecosystem: 0.05,
};

export class CategoryAnalyzer {
  static analyze(
    crawl: CrawlResult,
    citationMetrics: { citationRate: number; engineCoverage: number; citationQuality: number; competitiveStanding: number },
    localeCode: string = 'sl'
  ): { categoryScores: CategoryScores; categories: CategoryInfo[] } {
    const locale = getLocale(localeCode);
    const { citationRate, engineCoverage, citationQuality, competitiveStanding } = citationMetrics;

    // 1. Direct-Answer (10%)
    let directAnswer = 20.0;
    if (crawl.headingsCount > 0) {
      const h1 = crawl.headings.find((h) => h.tag === 'h1');
      if (h1 && crawl.wordCount >= 200) directAnswer = 75.0;
      else if (crawl.wordCount >= 150) directAnswer = 55.0;
    }
    if (crawl.qaHeadings.length > 0) directAnswer = Math.min(100.0, directAnswer + 15.0);

    // 2. Statistical Evidence (8%)
    const numTables = crawl.tablesCount || 0;
    const numLists = crawl.listsCount || 0;
    let statisticalEvidence = Math.min(100.0, 30.0 + numTables * 20.0 + Math.min(30.0, numLists * 5.0));

    // 3. Source Attribution (7%)
    const authLinks = crawl.outboundAuthorityLinksCount || 0;
    let sourceAttribution = 0.0;
    if (authLinks >= 5) sourceAttribution = 100.0;
    else if (authLinks >= 3) sourceAttribution = 85.0;
    else if (authLinks >= 1) sourceAttribution = 65.0;
    else sourceAttribution = 15.0;

    // 4. Sitemap, Metadata & Indexing Readiness (6% — mapped to llms_txt_readiness key for DB compatibility)
    let llmsTxtReadiness = 0.0;
    if (crawl.sitemap?.found) llmsTxtReadiness += 40.0;
    if ((crawl.metaDescription || '').trim().length >= 50 && (crawl.pageTitle || '').trim().length >= 10) llmsTxtReadiness += 25.0;
    else if ((crawl.pageTitle || '').trim().length >= 5) llmsTxtReadiness += 10.0;
    if (crawl.hasOpenGraph) llmsTxtReadiness += 20.0;
    if (crawl.robotsTxt?.found && !crawl.robotsTxt.allBotsDisallowed) llmsTxtReadiness += 15.0;
    llmsTxtReadiness = Math.min(100.0, llmsTxtReadiness);

    // 5. GEO Content Optimization (9%)
    let trustBase = authLinks >= 1 ? 80.0 : 35.0;
    let geoContentOpt = Math.min(100.0, citationRate * 0.6 + trustBase * 0.4);

    // 6. AI Native Features (7%)
    let aiNativeFeatures = 15.0;
    if (crawl.hasSchema) {
      const richCount = Array.isArray(crawl.schemaTypes) ? crawl.schemaTypes.length : 0;
      if (richCount >= 3) aiNativeFeatures = 100.0;
      else if (richCount === 2) aiNativeFeatures = 85.0;
      else aiNativeFeatures = 65.0;
    }

    // 7. Citability (7%)
    let citability = Math.min(100.0, citationQuality * 0.7 + (crawl.wordCount > 300 ? 30.0 : 10.0));

    // 8. Answer Readiness (6%)
    let answerReadiness = 10.0;
    if (crawl.hasFaqSection) {
      answerReadiness = Math.min(100.0, 80.0 + crawl.qaHeadings.length * 10.0);
    } else if (crawl.qaHeadings.length > 0) {
      answerReadiness = Math.min(80.0, 30.0 + crawl.qaHeadings.length * 15.0);
    } else if (crawl.headingsCount >= 5) {
      answerReadiness = 40.0;
    }

    // 9. Content Depth (6%)
    let contentDepth = 15.0;
    if (crawl.wordCount >= 1200) contentDepth = 100.0;
    else if (crawl.wordCount >= 700) contentDepth = 80.0;
    else if (crawl.wordCount >= 400) contentDepth = 60.0;
    else if (crawl.wordCount >= 200) contentDepth = 40.0;

    // 10. Crawlability (6%)
    let crawlability = crawl.statusCode === 200 ? 65.0 : 15.0;
    if (crawl.robotsTxt) {
      if (crawl.robotsTxt.allBotsDisallowed) {
        crawlability = 10.0; // Severe penalty: disallows all bots
      } else {
        const allowedBots = [
          crawl.robotsTxt.gptBotAllowed,
          crawl.robotsTxt.claudeBotAllowed,
          crawl.robotsTxt.perplexityBotAllowed,
          crawl.robotsTxt.googleExtendedAllowed,
        ].filter(Boolean).length;
        crawlability += (allowedBots / 4) * 20.0;
      }
    } else {
      crawlability += 15.0;
    }
    if (crawl.sitemap?.found) {
      crawlability = Math.min(100.0, crawlability + 10.0);
    }
    if (crawl.headingsCount > 0) {
      crawlability = Math.min(100.0, crawlability + 5.0);
    }

    // 11. Understandability (5%)
    const semanticTotal = crawl.semanticElements
      ? Object.values(crawl.semanticElements).reduce((a, b) => a + b, 0)
      : 0;
    let understandability = Math.min(100.0, 40.0 + semanticTotal * 10.0 + (crawl.hasOpenGraph ? 15.0 : 0.0));

    // 12. Trust & Authority (5%)
    let trustAuthority = Math.min(100.0, sourceAttribution * 0.7 + (crawl.hasFreshnessSignal ? 30.0 : 10.0));

    // 13. Performance (5%) - Continuous smooth interpolation to prevent cliff drops from minor network fluctuations
    let performance = 85.0;
    if (crawl.fetchTimeMs > 0) {
      const t = crawl.fetchTimeMs;
      if (t <= 300) {
        // Blazing fast (under 300ms): 98 - 100
        performance = Math.max(98.0, 100.0 - (t / 300) * 2.0);
      } else if (t <= 1200) {
        // Fast to standard (300ms -> 1200ms): smooth descent from 98 to 85
        performance = 98.0 - ((t - 300) / 900) * 13.0;
      } else if (t <= 3000) {
        // Standard to slow (1200ms -> 3000ms): smooth descent from 85 to 65
        performance = 85.0 - ((t - 1200) / 1800) * 20.0;
      } else if (t <= 6000) {
        // Slow to sluggish (3000ms -> 6000ms): smooth descent from 65 to 45
        performance = 65.0 - ((t - 3000) / 3000) * 20.0;
      } else {
        // Very slow (> 6000ms): smooth descent to floor of 30
        performance = Math.max(30.0, 45.0 - ((t - 6000) / 4000) * 15.0);
      }
    }

    // 14. Freshness (4%)
    let freshness = crawl.hasFreshnessSignal ? 85.0 : 35.0;

    // 15. Competitive GEO (4%)
    let competitiveGeo = competitiveStanding;

    // 16. International AI Ecosystem (5%)
    let intlAiEcosystem = engineCoverage;

    const categoryScores: CategoryScores = {
      direct_answer: Math.round(directAnswer * 10) / 10,
      statistical_evidence: Math.round(statisticalEvidence * 10) / 10,
      source_attribution: Math.round(sourceAttribution * 10) / 10,
      llms_txt_readiness: Math.round(llmsTxtReadiness * 10) / 10,
      geo_content_opt: Math.round(geoContentOpt * 10) / 10,
      ai_native_features: Math.round(aiNativeFeatures * 10) / 10,
      citability: Math.round(citability * 10) / 10,
      answer_readiness: Math.round(answerReadiness * 10) / 10,
      content_depth: Math.round(contentDepth * 10) / 10,
      crawlability: Math.round(crawlability * 10) / 10,
      understandability: Math.round(understandability * 10) / 10,
      trust_authority: Math.round(trustAuthority * 10) / 10,
      performance: Math.round(performance * 10) / 10,
      freshness: Math.round(freshness * 10) / 10,
      competitive_geo: Math.round(competitiveGeo * 10) / 10,
      intl_ai_ecosystem: Math.round(intlAiEcosystem * 10) / 10,
    };

    const categories: CategoryInfo[] = (Object.keys(categoryScores) as CategoryKey[]).map((key) => ({
      key,
      label: locale.categoryLabels[key] || key,
      weight: CATEGORY_WEIGHTS[key],
      score: categoryScores[key],
      benchmark: BENCHMARK_SCORES[key],
      description: locale.categoryDescriptions[key] || '',
    }));

    return { categoryScores, categories };
  }
}