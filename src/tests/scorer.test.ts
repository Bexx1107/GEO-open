import { describe, it, expect } from 'vitest';
import { GEOScorer } from '../lib/engine/scorer';
import { CrawlResult, CitationObservation, SupportedEngine } from '../lib/types';

describe('GEOScorer', () => {
  const makeObs = (o: Partial<CitationObservation> & Pick<CitationObservation, 'engine' | 'promptText' | 'intent' | 'cited'>): CitationObservation => ({
    isSourceCitation: false,
    competitorsFound: [],
    citedSources: [],
    position: null,
    citationType: null,
    sentiment: 'neutral',
    detectionReason: '',
    confidence: 1.0,
    matchedSpan: null,
    hedgePhraseFound: null,
    status: 'success',
    text: '',
    ...o,
  });

  const dummyCrawl: CrawlResult = {
    url: 'https://testclinic.com',
    finalUrl: 'https://testclinic.com',
    statusCode: 200,
    wordCount: 650,
    hasSchema: true,
    schemaTypes: ['LocalBusiness', 'FAQPage'],
    pageTitle: 'Test Clinic',
    metaDescription: 'Premier cosmetic and dermatology clinic offering certified clinical procedures.',
    sitemap: { url: 'https://testclinic.com/sitemap.xml', found: true, urlsCount: 25 },
    robotsTxt: { url: 'https://testclinic.com/robots.txt', found: true, gptBotAllowed: true, claudeBotAllowed: true, perplexityBotAllowed: true, googleExtendedAllowed: true, allBotsDisallowed: false },
    headings: [
      { tag: 'h1', text: 'Premier Cosmetic Clinic' },
      { tag: 'h2', text: 'Our Services' },
      { tag: 'h2', text: 'Common Questions' },
    ],
    headingsCount: 3,
    qaHeadings: ['Common Questions'],
    outboundAuthorityLinks: ['https://wikipedia.org'],
    outboundAuthorityLinksCount: 1,
    hasFaqSection: true,
    hasFreshnessSignal: true,
    hasOpenGraph: true,
    semanticElements: { main: 1, section: 3 },
    imagesTotal: 5,
    imagesWithAlt: 5,
    tablesCount: 1,
    listsCount: 3,
    llmsTxtFound: true,
    llmsTxtUrl: 'https://testclinic.com/llms.txt',
    fetchMethod: 'fetch+cheerio',
    fetchTimeMs: 250,
    responseSizeKb: 48,
    warnings: [],
  };

  it('calculates score and grade accurately for cited observations', () => {
    const observations: CitationObservation[] = [
      makeObs({
        engine: 'chatgpt',
        promptText: 'Best clinic?',
        intent: 'commercial',
        cited: true,
        position: 1,
        citationType: 'absorbed',
        sentiment: 'positive',
        detectionReason: 'Entity recommended',
        confidence: 1.0,
        matchedSpan: 'Test Clinic is highly recommended.',
        text: 'Test Clinic is top rated.',
      }),
      makeObs({
        engine: 'perplexity',
        promptText: 'Top clinic?',
        intent: 'commercial',
        cited: true,
        position: 2,
        citationType: 'mentioned',
        sentiment: 'neutral',
        detectionReason: 'Domain cited',
        confidence: 1.0,
        matchedSpan: 'Visit testclinic.com',
        text: 'Visit testclinic.com for appointments.',
      }),
    ];

    const result = GEOScorer.calculate({
      targetUrl: 'https://testclinic.com',
      brandName: 'Test Clinic',
      crawlResult: dummyCrawl,
      observations,
    });

    expect(result.geoScore).toBeGreaterThan(60);
    expect(['A', 'B', 'C']).toContain(result.grade);
    expect(result.citationRate).toBe(100);
    expect(result.shareOfModel).toBe(100);
    expect(result.winRate).toBe(50); // 1 out of 2 is position 1
    expect(result.podiumRate).toBe(100); // 2 out of 2 are in top 3
    expect(result.engineCoverage).toBe(100);
    expect(result.confidence).toBe(1.0);
    expect(result.marginOfError).toBe(0.0);
    expect(result.categoryScores.llms_txt_readiness).toBe(100);
  });

  it('returns 0 citation rate when no engines cite the brand', () => {
    const observations: CitationObservation[] = [
      makeObs({
        engine: 'chatgpt',
        promptText: 'Best clinic?',
        intent: 'commercial',
        cited: false,
        detectionReason: 'No mention',
        confidence: 0.9,
        text: 'Other clinics in the area.',
      }),
    ];

    const result = GEOScorer.calculate({
      targetUrl: 'https://testclinic.com',
      brandName: 'Test Clinic',
      crawlResult: dummyCrawl,
      observations,
    });

    expect(result.citationRate).toBe(0);
    expect(result.engineCoverage).toBe(0);
    expect(result.shareOfModel).toBe(0);
  });

  it('correctly aggregates competitor leaderboard and categorizes citation sources', () => {
    const observations: CitationObservation[] = [
      {
        engine: 'chatgpt',
        promptText: 'Najboljši ponudniki?',
        intent: 'commercial',
        cited: true,
        isSourceCitation: true,
        position: 1,
        citationType: 'absorbed',
        sentiment: 'positive',
        detectionReason: 'Verified',
        confidence: 1.0,
        matchedSpan: 'Test Clinic',
        hedgePhraseFound: null,
        status: 'success',
        text: '1. Test Clinic\n2. Rival Corp',
        competitorsFound: [{ name: 'Rival Corp', position: 2, domain: 'rival.si' }],
        citedSources: ['https://testclinic.com', 'https://slo-tech.com/forum/123'],
      },
      {
        engine: 'perplexity',
        promptText: 'Priporočila forum?',
        intent: 'discovery',
        cited: false,
        isSourceCitation: false,
        position: null,
        citationType: null,
        sentiment: 'neutral',
        detectionReason: 'No mention',
        confidence: 1.0,
        matchedSpan: null,
        hedgePhraseFound: null,
        status: 'success',
        text: '1. Rival Corp\n2. Alpha Clinic',
        competitorsFound: [
          { name: 'Rival Corp', position: 1, domain: 'rival.si' },
          { name: 'Alpha Clinic', position: 2 },
        ],
        citedSources: ['https://www.zps.si/nasveti-in-testi', 'https://slo-tech.com/forum/456'],
      },
    ];

    const result = GEOScorer.calculate({
      targetUrl: 'https://testclinic.com',
      brandName: 'Test Clinic',
      crawlResult: dummyCrawl,
      observations,
    });

    expect(result.shareOfModel).toBe(50); // 1 out of 2 queries
    expect(result.sourceCitationRate).toBe(50);
    expect(result.competitorLeaderboard.length).toBeGreaterThanOrEqual(2);
    expect(result.competitorLeaderboard[0].name).toBe('Rival Corp');
    expect(result.competitorLeaderboard[0].shareOfModel).toBe(100); // mentioned in both queries
    expect(result.competitorLeaderboard[0].winRate).toBe(50); // 1 out of 2 queries it was #1
    expect(result.competitorLeaderboard[0].podiumRate).toBe(100); // 2 out of 2 queries it was in top 3

    // Top sources
    const forumSource = result.topCitedSources.find((s) => s.domain === 'slo-tech.com');
    expect(forumSource).toBeDefined();
    expect(forumSource?.category).toBe('forum_community');
    expect(forumSource?.count).toBe(2);

    const zpsSource = result.topCitedSources.find((s) => s.domain === 'zps.si');
    expect(zpsSource).toBeDefined();
    expect(zpsSource?.category).toBe('comparison_portal');

    expect(result.citationGapSummary).toContain('Rival Corp');
  });

  it('never exceeds 100% engine coverage even when engines fail or have mixed outcomes', () => {
    // Scenario: chatgpt, claude, perplexity cited, gemini succeeded on 1 query but failed on another (in enginesFailed), ollama failed completely
    const observations: CitationObservation[] = [
      makeObs({
        engine: 'chatgpt',
        promptText: 'Best clinic?',
        intent: 'commercial',
        cited: true,
        position: 1,
        citationType: 'absorbed',
        sentiment: 'positive',
        detectionReason: 'Entity recommended',
        confidence: 1.0,
        matchedSpan: 'Test Clinic',
        text: 'Test Clinic is great.',
      }),
      makeObs({
        engine: 'gemini',
        promptText: 'Best clinic?',
        intent: 'commercial',
        cited: true,
        position: 1,
        citationType: 'absorbed',
        sentiment: 'positive',
        detectionReason: 'Entity recommended',
        confidence: 1.0,
        matchedSpan: 'Test Clinic',
        text: 'Test Clinic is great.',
      }),
      makeObs({
        engine: 'gemini',
        promptText: 'Top treatments?',
        intent: 'informational',
        cited: false,
        detectionReason: 'API error',
        confidence: 0.5,
        status: 'api_error',
      }),
      makeObs({
        engine: 'ollama',
        promptText: 'Best clinic?',
        intent: 'commercial',
        cited: false,
        detectionReason: 'Timeout',
        confidence: 0.5,
        status: 'api_error',
      }),
    ];

    const result = GEOScorer.calculate({
      targetUrl: 'https://testclinic.com',
      brandName: 'Test Clinic',
      crawlResult: dummyCrawl,
      observations,
      enginesFailed: ['gemini', 'ollama'],
    });

    // Coverage must be <= 100% and strictly > 0%
    expect(result.engineCoverage).toBeLessThanOrEqual(100);
    expect(result.engineCoverage).toBeGreaterThan(0);
    // Tested engines must include both chatgpt, gemini, and ollama
    expect(result.enginesUsed).toContain('chatgpt');
    expect(result.enginesUsed).toContain('gemini');
    expect(result.enginesUsed).toContain('ollama');
  });

  it('calculates distinct engineCoverage across tested engines while keeping geoScore proportional', () => {
    // 5 queries across 4 engines: ChatGPT (2/5 cited), Perplexity (2/5 cited), Gemini (0/5 cited), Claude (2/5 cited)
    const observations: CitationObservation[] = [];
    const engines: SupportedEngine[] = ['chatgpt', 'perplexity', 'gemini', 'claude'];
    const citedCounts: Record<SupportedEngine, number> = {
      chatgpt: 2,
      perplexity: 2,
      gemini: 0,
      claude: 2,
      copilot: 0,
      google_aio: 0,
      google_aimode: 0,
      ollama: 0,
    };

    for (const eng of engines) {
      for (let i = 0; i < 5; i++) {
        observations.push(makeObs({
          engine: eng,
          promptText: `Query ${i}`,
          intent: 'commercial',
          cited: i < citedCounts[eng],
          position: i < citedCounts[eng] ? 1 : null,
          citationType: 'mentioned',
          sentiment: 'neutral',
          detectionReason: 'test',
          confidence: 0.9,
          text: 'some text',
        }));
      }
    }

    const result = GEOScorer.calculate({
      targetUrl: 'https://harveynorman.si',
      brandName: 'Harvey Norman',
      crawlResult: dummyCrawl,
      observations,
    });

    // 3 of 4 tested engines cited the brand at least once -> 75% distinct engine coverage
    expect(result.engineCoverage).toBe(75);
    expect(result.shareOfModel).toBe(30); // 6 / 20 queries
  });

  it('scales competitiveStanding above 60% when brand clearly leads #1 competitor', () => {
    const observations: CitationObservation[] = [];
    for (let i = 0; i < 10; i++) {
      observations.push(makeObs({
        engine: 'chatgpt',
        promptText: `Q${i}`,
        intent: 'commercial',
        cited: i < 7, // 70% SoM
        position: i < 7 ? 1 : null,
        citationType: 'absorbed',
        sentiment: 'positive',
        competitorsFound: i < 4 ? [{ name: 'Rival A', position: 2 }] : [], // Rival A = 40% SoM
        text: 'Answer',
      }));
    }
    const result = GEOScorer.calculate({
      targetUrl: 'https://leader.si',
      brandName: 'Leader',
      crawlResult: dummyCrawl,
      observations,
    });
    expect(result.competitiveStanding).toBeGreaterThan(60);
  });

  it('correctly calculates trustMetrics and trust-weighted score for trust_reputation archetype', () => {
    const observations: CitationObservation[] = [
      makeObs({
        engine: 'chatgpt',
        promptText: 'Ali je podjetje Test Clinic zaupanja vredno?',
        intent: 'reputational',
        cited: true,
        sentiment: 'positive',
        text: 'Test Clinic je zelo ugledna in zaupanja vredna klinika z dolgo tradicijo.',
      }),
      makeObs({
        engine: 'perplexity',
        promptText: 'Kaj forumi pravijo o Test Clinic?',
        intent: 'comparative',
        cited: true,
        sentiment: 'positive',
        text: 'Na forumu Slo-Tech in Med.Over.Net so uporabniki zadovoljni s storitvami Test Clinic.',
        citedSources: ['https://slo-tech.com/forum/t1234', 'https://med.over.net/forum/t5678'],
      }),
      makeObs({
        engine: 'gemini',
        promptText: 'Ali so bile zabeležene kakšne pritožbe za Test Clinic?',
        intent: 'reputational',
        cited: true,
        sentiment: 'neutral',
        text: 'Vse ocene uporabnikov so odlične in storitve potekajo brezhibno ter pravočasno.',
      }),
    ];

    const result = GEOScorer.calculate({
      targetUrl: 'https://testclinic.com',
      brandName: 'Test Clinic',
      crawlResult: dummyCrawl,
      observations,
      auditArchetype: 'trust_reputation',
    });

    expect(result.auditArchetype).toBe('trust_reputation');
    expect(result.trustMetrics).toBeDefined();
    expect(result.trustMetrics?.trustScore).toBeGreaterThanOrEqual(70);
    expect(result.trustMetrics?.positiveSentimentPercent).toBeGreaterThanOrEqual(60);
    expect(result.trustMetrics?.riskCount).toBe(0);
    expect(result.trustMetrics?.detectedComplaints.length).toBe(0);
    expect(result.trustMetrics?.forumCitationCount).toBe(2);
    expect(result.citationGapSummary).toContain('Odličen ugled & varnost');
  });

  it('detects complaint and risk flags in trust_reputation archetype', () => {
    const observations: CitationObservation[] = [
      makeObs({
        engine: 'chatgpt',
        promptText: 'Ali so bile zabeležene kakšne pritožbe za Test Clinic?',
        intent: 'reputational',
        cited: true,
        sentiment: 'negative',
        text: 'Kupci poročajo o zamudah pri dostavi in težavah z reklamacijo.',
      }),
      makeObs({
        engine: 'perplexity',
        promptText: 'Ali je poslovanje varno?',
        intent: 'reputational',
        cited: true,
        sentiment: 'neutral',
        text: 'Poslovanje je večinoma urejeno, a preverite pogoje vračila.',
      }),
    ];

    const result = GEOScorer.calculate({
      targetUrl: 'https://testclinic.com',
      brandName: 'Test Clinic',
      crawlResult: dummyCrawl,
      observations,
      auditArchetype: 'trust_reputation',
    });

    expect(result.auditArchetype).toBe('trust_reputation');
    expect(result.trustMetrics).toBeDefined();
    expect(result.trustMetrics?.riskCount).toBeGreaterThan(0);
    expect(result.trustMetrics?.riskSentimentPercent).toBeGreaterThan(0);
    expect(result.trustMetrics?.detectedComplaints.length).toBeGreaterThan(0);
    expect(result.citationGapSummary).toContain('Opozorilo za ugled');
  });

  it('never counts uncited observations in sourceCitationRate even if isSourceCitation flag is stale', () => {
    const observations: CitationObservation[] = [
      makeObs({
        engine: 'chatgpt',
        promptText: 'Test',
        intent: 'commercial',
        cited: false,
        isSourceCitation: true,
        text: 'Only competitors mentioned.',
      }),
    ];
    const result = GEOScorer.calculate({
      targetUrl: 'https://testclinic.com',
      brandName: 'Test Clinic',
      crawlResult: dummyCrawl,
      observations,
    });
    expect(result.sourceCitationRate).toBe(0);
  });
});