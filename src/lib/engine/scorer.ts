import {
  CitationObservation,
  GEOScoreResult,
  SupportedEngine,
  CrawlResult,
  CompetitorMention,
  CitationSource,
  CitationSourceCategory,
} from '../types';
import { CategoryAnalyzer } from './category-analyzer';
import { GapDetector } from './gap-detector';
import { FixGenerator, SchemaGenerator, LlmsTxtGenerator } from './optimizer';
import { TechnicalGeoAnalyzer } from './technical-geo-analyzer';
import { FactChecker } from './fact-checker';
import { isExternalWebCitation, cleanCitationDomain } from '../analytics/aggregate';

export const ENGINE_WEIGHTS: Record<SupportedEngine, number> = {
  chatgpt: 0.25,
  google_aio: 0.20,
  google_aimode: 0.20,
  gemini: 0.20,
  copilot: 0.20,
  perplexity: 0.15,
  claude: 0.10,
  ollama: 0.10,
};

const TYPE_WEIGHTS = { absorbed: 1.0, mentioned: 0.5 };
const POSITION_WEIGHTS: Record<number, number> = { 1: 1.0, 2: 0.75, 3: 0.5 };
const SENTIMENT_WEIGHTS = { positive: 1.0, neutral: 0.8, negative: 0.4 };

export class GEOScorer {
  static calculate(params: {
    targetUrl: string;
    brandName: string;
    industry?: string;
    location?: string;
    localeCode?: string;
    crawlResult: CrawlResult;
    observations: CitationObservation[];
    competitorObservations?: CitationObservation[];
    enginesFailed?: string[];
    auditArchetype?: 'raw_discovery' | 'trust_reputation' | 'custom';
  }): GEOScoreResult {
    const {
      targetUrl,
      brandName,
      industry = 'general',
      location = 'Ljubljana',
      localeCode = 'sl',
      crawlResult,
      observations,
      competitorObservations = [],
      enginesFailed = [],
      auditArchetype = 'raw_discovery',
    } = params;

    const cleanTargetDomain = targetUrl
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .replace(/\/.*$/, '')
      .trim();

    // Filter measurable observations (successful, non-empty)
    const measurable = observations.filter(
      (o) => o.status === 'success' || o.status === 'cached' || o.status === 'mock_success'
    );
    const unknown = observations.filter((o) => !measurable.includes(o));
    const cited = measurable.filter((o) => o.cited);

    // 1. Citation Rate (0 - 100) — weighted by engine importance
    let totalWeight = 0;
    let citedWeight = 0;
    for (const obs of measurable) {
      const w = ENGINE_WEIGHTS[obs.engine] || 0.15;
      totalWeight += w;
      if (obs.cited) citedWeight += w;
    }
    const citationRate = totalWeight > 0 ? (citedWeight / totalWeight) * 100.0 : 0.0;

    // 2. Share of Model (SoM), Win Rate, Podium Rate & Source Citation Rate
    const somCount = cited.length;
    const shareOfModel = measurable.length > 0 ? Math.round((somCount / measurable.length) * 1000) / 10 : 0.0;

    const winCount = measurable.filter((o) => o.cited && o.position === 1).length;
    const winRate = measurable.length > 0 ? Math.round((winCount / measurable.length) * 1000) / 10 : 0.0;

    const podiumCount = measurable.filter(
      (o) => o.cited && typeof o.position === 'number' && o.position >= 1 && o.position <= 3
    ).length;
    const podiumRate = measurable.length > 0 ? Math.round((podiumCount / measurable.length) * 1000) / 10 : 0.0;

    const directSourcesCount = measurable.filter((o) => o.cited && o.isSourceCitation).length;
    const sourceCitationRate = measurable.length > 0 ? Math.round((directSourcesCount / measurable.length) * 1000) / 10 : 0.0;

    // 3. Engine Coverage (0 - 100) — distinct share of tested AI engines that cite/know the brand,
    // plus proportional per-engine consistency (used inside geoScore so isolated single hits don't inflate it).
    const allEnginesTested = new Set<SupportedEngine>();
    observations.forEach((o) => allEnginesTested.add(o.engine));
    enginesFailed.forEach((e) => allEnginesTested.add(e as SupportedEngine));

    let allWeight = 0;
    let citingWeight = 0;
    let enginesCitingCount = 0;
    for (const e of allEnginesTested) {
      const w = ENGINE_WEIGHTS[e] || 0.15;
      allWeight += w;
      const obsInEngine = observations.filter((o) => o.engine === e);
      const citedInEngine = obsInEngine.filter((o) => o.cited);
      if (citedInEngine.length > 0) enginesCitingCount++;
      const engineCitationRate = obsInEngine.length > 0 ? citedInEngine.length / obsInEngine.length : 0;
      citingWeight += w * engineCitationRate;
    }

    const engineConsistency =
      allWeight > 0 ? Math.min(100.0, Math.max(0.0, (citingWeight / allWeight) * 100.0)) : 0.0;
    const engineCoverage =
      allEnginesTested.size > 0
        ? Math.min(100.0, Math.max(0.0, Math.round((enginesCitingCount / allEnginesTested.size) * 1000) / 10))
        : 0.0;

    // 4. Citation Quality (0 - 100) — type * position * sentiment
    // Damped by sample volume confidence so isolated single mentions cannot disproportionately inflate the score.
    let citationQuality = 0.0;
    if (cited.length > 0) {
      const qualityScores: number[] = [];
      for (const obs of cited) {
        const typeW = obs.citationType ? TYPE_WEIGHTS[obs.citationType] : 0.3;
        const posW = obs.position ? POSITION_WEIGHTS[obs.position] || 0.35 : 0.4;
        const sentW = SENTIMENT_WEIGHTS[obs.sentiment] || 0.8;
        qualityScores.push(typeW * posW * sentW);
      }
      const rawQuality = (qualityScores.reduce((a, b) => a + b, 0) / qualityScores.length) * 100.0;
      // Require at least 5 citations for full confidence; fewer citations scale proportionally
      const targetConfidenceCitations = Math.min(5, Math.max(2, Math.ceil(measurable.length * 0.08)));
      const confidence = Math.min(1.0, cited.length / targetConfidenceCitations);
      citationQuality = Math.round(rawQuality * confidence * 10) / 10;
    }

    // 5. Competitor Extraction & Leaderboard Aggregation
    const competitorMap = new Map<string, { name: string; domain?: string; count: number; positions: number[] }>();

    for (const obs of measurable) {
      if (Array.isArray(obs.competitorsFound)) {
        for (const comp of obs.competitorsFound) {
          const key = comp.name.toLowerCase().trim();
          if (!competitorMap.has(key)) {
            competitorMap.set(key, {
              name: comp.name,
              domain: comp.domain,
              count: 0,
              positions: [],
            });
          }
          const entry = competitorMap.get(key)!;
          entry.count++;
          if (typeof comp.position === 'number' && comp.position > 0) {
            entry.positions.push(comp.position);
          }
          if (comp.domain && !entry.domain) entry.domain = comp.domain;
        }
      }
    }

    const competitorLeaderboard: CompetitorMention[] = Array.from(competitorMap.values())
      .map((c) => {
        const wins = c.positions.filter((p) => p === 1).length;
        const podiums = c.positions.filter((p) => p >= 1 && p <= 3).length;
        return {
          name: c.name,
          domain: c.domain,
          count: c.count,
          shareOfModel: measurable.length > 0 ? Math.round((c.count / measurable.length) * 1000) / 10 : 0,
          positions: c.positions,
          bestPosition: c.positions.length > 0 ? Math.min(...c.positions) : null,
          winRate: measurable.length > 0 ? Math.round((wins / measurable.length) * 1000) / 10 : 0,
          podiumRate: measurable.length > 0 ? Math.round((podiums / measurable.length) * 1000) / 10 : 0,
        };
      })
      .sort((a, b) => b.shareOfModel - a.shareOfModel || (a.bestPosition ?? 99) - (b.bestPosition ?? 99));

    // 6. Competitive Standing Calculation (log-scaled benchmark curve — no volatility cliff)
    let competitiveStanding = 0.0;
    if (measurable.length > 0) {
      if (competitorLeaderboard.length > 0) {
        if (shareOfModel === 0) {
          competitiveStanding = 0.0;
        } else {
          const topCompSoM = competitorLeaderboard[0].shareOfModel;
          // Ratio of our share-of-model vs the top competitor's (min 1 to avoid div-by-0).
          const ratio = shareOfModel / Math.max(topCompSoM, 1.0);
          // Log-scaled curve centered at ratio=1 (tied with top competitor) -> 50.
          // Each doubling of the ratio adds +25 points, each halving subtracts 25,
          // matching the UI market-leader threshold (>60% when meaningfully ahead of #2).
          //   ratio=0.25 -> 0, ratio=0.5 -> 25, ratio=1 -> 50,
          //   ratio=1.5 -> ~64.6, ratio=2 -> 75, ratio>=3.48 -> 95 (cap).
          const logRatio = Math.log2(Math.max(ratio, 0.001));
          competitiveStanding = Math.round(Math.min(95.0, Math.max(0.0, 50.0 + 25.0 * logRatio)) * 10) / 10;
        }
      } else {
        // No competitors detected: neutral baseline, strictly proportional to actual citations.
        competitiveStanding = shareOfModel > 0 ? Math.min(95.0, shareOfModel) : 0.0;
      }
    }

    // 7. Citation Sources Categorization & Aggregation
    const sourceMap = new Map<string, { domain: string; url: string; count: number; engine: SupportedEngine }>();

    for (const obs of measurable) {
      if (Array.isArray(obs.citedSources)) {
        for (const rawUrl of obs.citedSources) {
          try {
            const domain = cleanCitationDomain(rawUrl);
            if (!domain) continue;

            const existing = sourceMap.get(domain);
            if (existing) {
              existing.count++;
            } else {
              sourceMap.set(domain, {
                domain,
                url: rawUrl,
                count: 1,
                engine: obs.engine,
              });
            }
          } catch {
            // ignore malformed URL
          }
        }
      }
    }

    const topCitedSources: CitationSource[] = Array.from(sourceMap.values())
      .map((s) => ({
        domain: s.domain,
        url: s.url,
        count: s.count,
        engine: s.engine,
        category: categorizeDomain(s.domain, cleanTargetDomain, competitorLeaderboard),
      }))
      .sort((a, b) => b.count - a.count);

    // 8. Archetype-Aware Analysis (Trust & Reputation vs RAW Discovery)
    const isTrustArchetype = auditArchetype === 'trust_reputation';

    let positiveCount = 0;
    let negativeCount = 0;
    let neutralCount = 0;
    const detectedComplaints: string[] = [];
    const riskKeywords = [
      'pritožb', 'prevar', 'zamud', 'težav', 'reklamacij', 'goljufij', 'dolgov', 'blokad',
      'opozoril', 'tožb', 'neodzivn', 'slaba izkušnja', 'slabe izkušnje', 'scam', 'complaint',
      'fraud', 'lawsuit', 'unresponsive', 'hidden fees', 'skriti stroški'
    ];

    for (const obs of measurable) {
      const textLower = (obs.text || '').toLowerCase();
      const s = obs.aiJudgeResult?.sentiment || obs.sentiment;
      if (s === 'positive') positiveCount++;
      else if (s === 'negative') negativeCount++;
      else neutralCount++;

      for (const kw of riskKeywords) {
        if (textLower.includes(kw)) {
          const idx = textLower.indexOf(kw);
          const prefix = textLower.slice(Math.max(0, idx - 25), idx).trim();
          const isNegated = /(?:ni|brez|nobenih|nobene|nobenega|ne zaznavamo|nismo zaznali|nismo našli|ne najdemo|no|zero|without)\s+(?:zabeleženih\s+|večjih\s+|znanih\s+)?$/i.test(prefix);

          if (!isNegated) {
            const snippetStart = Math.max(0, idx - 25);
            const snippetEnd = Math.min(obs.text.length, idx + kw.length + 35);
            const snippet = obs.text.slice(snippetStart, snippetEnd).replace(/[\r\n]+/g, ' ').trim();
            if (snippet && !detectedComplaints.some((c) => c.toLowerCase().includes(kw))) {
              detectedComplaints.push(`[${obs.engine}] »...${snippet}...«`);
            }
          }
        }
      }
    }

    const totalMeasurable = measurable.length || 1;
    const positiveSentimentPercent = Math.round((positiveCount / totalMeasurable) * 100);
    const riskSentimentPercent = Math.round((negativeCount / totalMeasurable) * 100);
    const neutralSentimentPercent = Math.max(0, 100 - positiveSentimentPercent - riskSentimentPercent);

    const forumCitationCount = topCitedSources
      .filter((s) =>
        s.category === 'forum_community' ||
        s.category === 'comparison_portal' ||
        s.domain.includes('slo-tech') ||
        s.domain.includes('med.over.net') ||
        s.domain.includes('zps.si') ||
        s.domain.includes('reddit') ||
        s.domain.includes('trustpilot')
      )
      .reduce((acc, s) => acc + s.count, 0);

    const riskCount = detectedComplaints.length + negativeCount;
    const trustScore = Math.max(
      0,
      Math.min(100, Math.round(positiveSentimentPercent * 1.0 + neutralSentimentPercent * 0.65 - riskCount * 4))
    );

    const trustMetrics = {
      trustScore,
      positiveSentimentPercent,
      neutralSentimentPercent,
      riskSentimentPercent,
      riskCount,
      detectedComplaints: detectedComplaints.slice(0, 8),
      forumCitationCount,
    };

    // 9. Citation Gap Summary Formulation
    const topComp = competitorLeaderboard[0];
    const thirdPartySources = topCitedSources.filter(
      (s) => s.category === 'forum_community' || s.category === 'comparison_portal' || s.category === 'news_media'
    );
    const topSourceNames = thirdPartySources.slice(0, 3).map((s) => s.domain).join(', ');

    let citationGapSummary = '';
    if (isTrustArchetype) {
      if (trustScore >= 80 && riskCount === 0) {
        citationGapSummary = `Odličen ugled & varnost: AI modeli potrjujejo verodostojnost, stabilnost in legitimnost podjetja "${brandName}". Ni zaznanih pritožb ali tveganj.`;
      } else if (riskCount > 0) {
        citationGapSummary = `Opozorilo za ugled: AI modeli zaznavajo ${riskCount} signalov tveganj ali pritožb strank. Zaznano ${forumCitationCount} omemb na forumih in primerjalnikih. Priporočamo proaktivno zaščito ugleda in objavo uradnih pojasnil.`;
      } else {
        citationGapSummary = `Nevtralen profil zaupanja: AI modeli imajo omejeno število neodvisnih potrditev verodostojnosti za "${brandName}". Povečajte prisotnost uradnih certifikatov, ZPS potrdil in ocene na zaupanja vrednih platformah.`;
      }
    } else if (topComp && topComp.shareOfModel > shareOfModel) {
      citationGapSummary = `Vodilni konkurent "${topComp.name}" dosega ${topComp.shareOfModel} % deleža priporočil v AI odgovorih (vaša znamka: ${shareOfModel} %). AI modeli pogosto črpajo iz zunanjih virov (${topSourceNames || 'primerjalni portali in forumi'}), kjer je vaša prisotnost premajhna.`;
    } else if (shareOfModel >= 60) {
      citationGapSummary = `Močan položaj: Vaša znamka dosega ${shareOfModel} % delež priporočil v AI odgovorih in vodi pred konkurenco. Ohranjajte avtoritativne citate na ključnih virih (${topSourceNames || 'strokovni mediji'}).`;
    } else {
      citationGapSummary = `Prisotnost v odgovorih znaša ${shareOfModel} % delež priporočil. Za večjo citiranost morate okrepiti prisotnost na tretjih virih (${topSourceNames || 'forumi, ocene uporabnikov in mediji'}), iz katerih AI motorji črpajo dejstva.`;
    }

    // Live AI Visibility / Off-Page Response Score
    let liveVisibilityScore = isTrustArchetype
      ? trustScore
      : citationRate * 0.50 +
        engineConsistency * 0.15 +
        citationQuality * 0.25 +
        competitiveStanding * 0.10;
    liveVisibilityScore = Math.round(Math.min(100.0, Math.max(0.0, liveVisibilityScore)) * 10) / 10;

    // Technical On-Page GEO Audit (Lighthouse for GEO)
    const technicalAudit = TechnicalGeoAnalyzer.analyze(crawlResult);
    const technicalGeoScore = technicalAudit.overallScore;

    // Harmonized Balanced Score:
    // In Trust mode: 40% Technical On-Page Trust + 60% Live AI Trust & Safety
    // In RAW Discovery: 30% Technical On-Page + 70% Live AI Visibility
    let geoScore = measurable.length > 0
      ? Math.round(
          (isTrustArchetype
            ? technicalGeoScore * 0.40 + liveVisibilityScore * 0.60
            : technicalGeoScore * 0.30 + liveVisibilityScore * 0.70) * 10
        ) / 10
      : technicalGeoScore;

    geoScore = Math.round(Math.min(100.0, Math.max(0.0, geoScore)) * 10) / 10;

    // Grade Mapping
    let grade: 'A' | 'B' | 'C' | 'D' | 'F' = 'F';
    if (geoScore >= 85) grade = 'A';
    else if (geoScore >= 70) grade = 'B';
    else if (geoScore >= 55) grade = 'C';
    else if (geoScore >= 40) grade = 'D';

    // Confidence Calculation
    const expectedPoints = observations.length;
    const actualPoints = measurable.length;
    const coverageConfidence = Math.min(actualPoints / Math.max(1, expectedPoints), 1.0);
    const avgParserConf =
      measurable.length > 0
        ? measurable.reduce((acc, o) => acc + (o.confidence ?? 0.5), 0) / measurable.length
        : 0.5;

    const confidence = Math.round((coverageConfidence * 0.6 + avgParserConf * 0.4) * 100) / 100;
    const marginOfError = Math.round((1 - confidence) * 15 * 10) / 10;

    // 16 Categories Analysis
    const { categoryScores, categories } = CategoryAnalyzer.analyze(
      crawlResult,
      { citationRate, engineCoverage, citationQuality, competitiveStanding },
      localeCode
    );

    // Gap Detection & Action Plan
    const gaps = GapDetector.detect(categoryScores, {
      industry: crawlResult?.detectedIndustry || industry,
      topCompetitorShare: competitorLeaderboard[0]?.shareOfModel,
      competitorCount: competitorLeaderboard.length,
    });
    const actionPlan = FixGenerator.generate(gaps, localeCode, {
      brandName,
      targetUrl,
      industry,
      location,
      crawlResult,
      localeCode,
      topCitedSources,
      competitors: competitorLeaderboard,
    });

    // Code Generation
    const generatedSchema = SchemaGenerator.generateLocalBusiness({
      name: brandName,
      url: targetUrl,
      locality: location,
    });
    const llmsTxt = LlmsTxtGenerator.generate({
      brandName,
      targetUrl,
      description: crawlResult.metaDescription || `Official services for ${brandName}`,
      services: crawlResult.headings.filter((h) => h.tag === 'h2').map((h) => h.text).slice(0, 5),
    });

    const factCheckReport = FactChecker.audit({
      crawlResult,
      observations,
      brandName,
    });

    return {
      id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      targetUrl,
      brandName,
      industry,
      location,
      locale: localeCode,
      timestamp: new Date().toISOString(),
      geoScore,
      grade,
      citationRate: Math.round(citationRate * 10) / 10,
      engineCoverage: Math.round(engineCoverage * 10) / 10,
      citationQuality: Math.round(citationQuality * 10) / 10,
      competitiveStanding: Math.round(competitiveStanding * 10) / 10,
      shareOfModel,
      winRate,
      podiumRate,
      sourceCitationRate,
      competitorLeaderboard,
      topCitedSources,
      citationGapSummary,
      confidence,
      marginOfError,
      categoryScores,
      categories,
      gaps,
      actionPlan,
      generatedSchema,
      llmsTxt,
      crawlResult,
      observations,
      enginesFailed,
      enginesUsed: Array.from(allEnginesTested),
      measurableObservations: measurable.length,
      unknownObservations: unknown.length,
      scoreCompleteness: Math.round(coverageConfidence * 100) / 100,
      technicalGeoScore,
      liveVisibilityScore,
      technicalAudit,
      auditArchetype,
      trustMetrics,
      factCheckReport,
    };
  }
}

function categorizeDomain(
  domain: string,
  targetDomain: string,
  competitors: CompetitorMention[]
): CitationSourceCategory {
  const d = domain.toLowerCase();

  if (d.includes(targetDomain) || targetDomain.includes(d)) {
    return 'target_site';
  }

  // Known community & forum sites
  if (
    d.includes('slo-tech.com') ||
    d.includes('reddit.com') ||
    d.includes('med.over.net') ||
    d.includes('starsevskicik.si') ||
    d.includes('avtomobilizem.com') ||
    d.includes('forum-lov.org') ||
    d.includes('mojpes.net') ||
    d.includes('quora.com')
  ) {
    return 'forum_community';
  }

  // Comparison & review portals
  if (
    d.includes('zps.si') ||
    d.includes('ceneje.si') ||
    d.includes('primerjaj.si') ||
    d.includes('trustpilot.com') ||
    d.includes('tripadvisor.com') ||
    d.includes('mimovrste.com') ||
    d.includes('shoppster.si')
  ) {
    return 'comparison_portal';
  }

  // News & editorial media
  if (
    d.includes('delo.si') ||
    d.includes('finance.si') ||
    d.includes('rtvslo.si') ||
    d.includes('siol.net') ||
    d.includes('zurnal24.si') ||
    d.includes('vecer.com') ||
    d.includes('dnevnik.si') ||
    d.includes('24ur.com') ||
    d.includes('mladina.si') ||
    d.includes('primorske.si') ||
    d.includes('forbes.n1info.si') ||
    d.includes('n1info.si')
  ) {
    return 'news_media';
  }

  // Authority registers & directories
  if (
    d.includes('bizi.si') ||
    d.includes('itis.si') ||
    d.includes('gvin.com') ||
    d.includes('najdi.si') ||
    d.includes('ajpes.si') ||
    d.includes('gov.si') ||
    d.includes('stat.si') ||
    d.includes('e-uprava.gov.si')
  ) {
    return 'authority_directory';
  }

  // Check against competitor domains
  for (const comp of competitors) {
    if (comp.domain && (d.includes(comp.domain) || comp.domain.includes(d))) {
      return 'competitor_site';
    }
  }

  return 'other';
}