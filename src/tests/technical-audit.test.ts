import { describe, it, expect } from 'vitest';
import { TechnicalGeoAnalyzer } from '../lib/engine/technical-geo-analyzer';
import { CategoryAnalyzer } from '../lib/engine/category-analyzer';
import { CrawlResult } from '../lib/types';

describe('TechnicalGeoAnalyzer', () => {
  const baseCrawl: CrawlResult = {
    url: 'https://example-trgovina.si',
    finalUrl: 'https://example-trgovina.si',
    statusCode: 200,
    wordCount: 850,
    hasSchema: true,
    schemaTypes: ['Store', 'Organization'],
    pageTitle: 'Example Trgovina - Tehnika in Dom',
    metaDescription: 'Najboljša spletna trgovina za tehniko, gospodinjske aparate in opremo za dom v Sloveniji.',
    sitemap: { url: 'https://example-trgovina.si/sitemap.xml', found: true, urlsCount: 40 },
    headings: [
      { tag: 'h1', text: 'Vse za dom in tehniko' },
      { tag: 'h2', text: 'Kje nas najdete?' },
      { tag: 'h2', text: 'Kakšni so plačilni pogoji in garancija?' },
    ],
    headingsCount: 3,
    qaHeadings: ['Kje nas najdete?', 'Kakšni so plačilni pogoji in garancija?'],
    outboundAuthorityLinks: ['https://bizi.si/primer-trgovina'],
    outboundAuthorityLinksCount: 1,
    hasFaqSection: true,
    hasFreshnessSignal: true,
    hasOpenGraph: true,
    semanticElements: { main: 1, section: 4 },
    imagesTotal: 6,
    imagesWithAlt: 6,
    tablesCount: 2,
    listsCount: 4,
    llmsTxtFound: true,
    llmsTxtUrl: 'https://example-trgovina.si/llms.txt',
    llmsTxtFullFound: true,
    llmsTxtFullUrl: 'https://example-trgovina.si/llms-full.txt',
    fetchMethod: 'fetch+cheerio',
    fetchTimeMs: 180,
    responseSizeKb: 45,
    ragCleanRatio: 18.5,
    factCount: 24,
    factDensityRatio: 2.8,
    directAnswerScore: 85,
    sameAsLinks: [
      'https://www.bizi.si/primer-trgovina-d-o-o/',
      'https://www.linkedin.com/company/primer-trgovina',
    ],
    aiBotProbes: [
      {
        botName: 'GPTBot',
        userAgent: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
        isAccessible: true,
        httpStatus: 200,
        latencyMs: 120,
        isBlockedByWaf: false,
        allowedInRobotsTxt: true,
        category: 'openai',
        diagnosticNote: 'Dostop odobren (HTTP 200)',
      },
      {
        botName: 'ClaudeBot',
        userAgent: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +https://www.anthropic.com/claudebot)',
        isAccessible: true,
        httpStatus: 200,
        latencyMs: 135,
        isBlockedByWaf: false,
        allowedInRobotsTxt: true,
        category: 'anthropic',
        diagnosticNote: 'Dostop odobren (HTTP 200)',
      },
      {
        botName: 'PerplexityBot',
        userAgent: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
        isAccessible: true,
        httpStatus: 200,
        latencyMs: 140,
        isBlockedByWaf: false,
        allowedInRobotsTxt: true,
        category: 'perplexity',
        diagnosticNote: 'Dostop odobren (HTTP 200)',
      },
      {
        botName: 'Google-Extended',
        userAgent: 'Mozilla/5.0 (compatible; Google-Extended)',
        isAccessible: true,
        httpStatus: 200,
        latencyMs: 110,
        isBlockedByWaf: false,
        allowedInRobotsTxt: true,
        category: 'google',
        diagnosticNote: 'Dostop odobren (HTTP 200)',
      },
    ],
    warnings: [],
  };

  it('calculates Grade A and high score for fully optimized website', () => {
    const result = TechnicalGeoAnalyzer.analyze(baseCrawl);

    expect(result.overallScore).toBeGreaterThanOrEqual(85);
    expect(result.grade).toBe('A');
    expect(result.pillars).toHaveLength(6);

    const totalWeight = result.pillars.reduce((acc, p) => acc + p.weight, 0);
    expect(Math.round(totalWeight * 100) / 100).toBe(1.0);

    const botPillar = result.pillars.find((p) => p.id === 'bot_access');
    expect(botPillar?.status).toBe('pass');
    expect(botPillar?.score).toBe(100);

    const idxPillar = result.pillars.find((p) => p.id === 'crawl_indexability');
    expect(idxPillar?.status).toBe('pass');
    expect(idxPillar?.score).toBe(100);

    const schemaPillar = result.pillars.find((p) => p.id === 'schema_entities');
    expect(schemaPillar?.status).toBe('pass');
    expect(schemaPillar?.score).toBeGreaterThanOrEqual(80);
  });

  it('detects WAF bot blocks, missing llms.txt, and missing schema with Grade F/D', () => {
    const blockedCrawl: CrawlResult = {
      ...baseCrawl,
      hasOpenGraph: false,
      sitemap: { url: 'https://example-trgovina.si/sitemap.xml', found: false },
      fetchTimeMs: 4200,
      llmsTxtFound: false,
      llmsTxtUrl: '',
      llmsTxtFullFound: false,
      llmsTxtFullUrl: undefined,
      ragCleanRatio: 4.2,
      wordCount: 150,
      factCount: 2,
      factDensityRatio: 0.4,
      directAnswerScore: 20,
      hasFaqSection: false,
      qaHeadings: [],
      schemaTypes: [],
      sameAsLinks: [],
      aiBotProbes: [
        {
          botName: 'GPTBot',
          userAgent: 'test',
          isAccessible: false,
          httpStatus: 403,
          latencyMs: 80,
          isBlockedByWaf: true,
          allowedInRobotsTxt: false,
          category: 'openai',
          diagnosticNote: 'Cloudflare / WAF blokada (HTTP 403)',
        },
        {
          botName: 'ClaudeBot',
          userAgent: 'test',
          isAccessible: false,
          httpStatus: 403,
          latencyMs: 85,
          isBlockedByWaf: true,
          allowedInRobotsTxt: false,
          category: 'anthropic',
          diagnosticNote: 'Cloudflare / WAF blokada (HTTP 403)',
        },
      ],
      robotsTxt: {
        url: 'https://example-trgovina.si/robots.txt',
        found: true,
        gptBotAllowed: false,
        claudeBotAllowed: false,
        perplexityBotAllowed: false,
        googleExtendedAllowed: false,
        allBotsDisallowed: false,
      },
    };

    const result = TechnicalGeoAnalyzer.analyze(blockedCrawl);

    expect(result.overallScore).toBeLessThan(50);
    expect(['D', 'F']).toContain(result.grade);

    const botPillar = result.pillars.find((p) => p.id === 'bot_access');
    expect(botPillar?.status).toBe('fail');
    expect(botPillar?.codeSnippet).toContain('User-agent: GPTBot');

    const idxPillar = result.pillars.find((p) => p.id === 'crawl_indexability');
    expect(idxPillar).toBeDefined();
    expect(idxPillar?.score).toBeLessThan(75);

    const schemaPillar = result.pillars.find((p) => p.id === 'schema_entities');
    expect(schemaPillar?.status).toBe('fail');
    expect(schemaPillar?.codeSnippet).toContain('sameAs');
  });

  it('scores crawl_indexability high when sitemap, metadata, OpenGraph, semantics, and fast TTFB are present', () => {
    const cleanSeoCrawl: CrawlResult = {
      ...baseCrawl,
      pageTitle: 'Vodilni ponudnik storitev v Sloveniji',
      metaDescription: 'Celovit pregled ponudbe, cenika, referenc in kontaktnih podatkov za stranke po vsej Sloveniji.',
      hasOpenGraph: true,
      semanticElements: { main: 1, article: 2, section: 3 },
      headingsCount: 6,
      fetchTimeMs: 420,
      sitemap: { url: 'https://example-trgovina.si/sitemap.xml', found: true, urlsCount: 25 },
    };

    const result = TechnicalGeoAnalyzer.analyze(cleanSeoCrawl);
    const idxPillar = result.pillars.find((p) => p.id === 'crawl_indexability');

    expect(idxPillar?.score).toBe(100);
    expect(idxPillar?.status).toBe('pass');
  });

  it('differentiates Cloudflare residential IP challenge from true robots.txt block', () => {
    const cfChallengedCrawl: CrawlResult = {
      ...baseCrawl,
      robotsTxt: {
        url: 'https://example-trgovina.si/robots.txt',
        found: true,
        gptBotAllowed: true,
        claudeBotAllowed: true,
        perplexityBotAllowed: true,
        googleExtendedAllowed: true,
        allBotsDisallowed: false,
      },
      aiBotProbes: [
        {
          botName: 'GPTBot',
          userAgent: 'Mozilla/5.0 ... GPTBot/1.2',
          isAccessible: false,
          httpStatus: 403,
          latencyMs: 110,
          isBlockedByWaf: true,
          allowedInRobotsTxt: true,
          category: 'openai',
          diagnosticNote: 'Cloudflare WAF izziva neoverjen IP (403).',
          isCloudflare: true,
          wafType: 'cloudflare',
          verifiedBotRuleRecommended: true,
        },
        {
          botName: 'ClaudeBot',
          userAgent: 'Mozilla/5.0 ... ClaudeBot/1.0',
          isAccessible: false,
          httpStatus: 403,
          latencyMs: 115,
          isBlockedByWaf: true,
          allowedInRobotsTxt: true,
          category: 'anthropic',
          diagnosticNote: 'Cloudflare WAF izziva neoverjen IP (403).',
          isCloudflare: true,
          wafType: 'cloudflare',
          verifiedBotRuleRecommended: true,
        },
      ],
    };

    const result = TechnicalGeoAnalyzer.analyze(cfChallengedCrawl);
    const botPillar = result.pillars.find((p) => p.id === 'bot_access');

    // Should NOT crash to 10 points because robots.txt allows bots
    expect(botPillar?.score).toBeGreaterThanOrEqual(70);
    expect(botPillar?.status).toMatch(/pass|warn/);
    expect(botPillar?.recommendation).toContain('Allow Verified Bots');
    expect(botPillar?.findings.some((f) => f.includes('Cloudflare WAF'))).toBe(true);
  });

  it('calculates performance score with smooth continuous interpolation without cliff drops', () => {
    const citationMetrics = {
      citationRate: 50,
      engineCoverage: 80,
      citationQuality: 70,
      competitiveStanding: 60,
    };

    const crawl1150 = { ...baseCrawl, fetchTimeMs: 1150 };
    const crawl1250 = { ...baseCrawl, fetchTimeMs: 1250 };
    const result1150 = CategoryAnalyzer.analyze(crawl1150, citationMetrics, 'sl');
    const result1250 = CategoryAnalyzer.analyze(crawl1250, citationMetrics, 'sl');

    const score1150 = result1150.categoryScores.performance;
    const score1250 = result1250.categoryScores.performance;

    // A 100ms jitter around 1200ms must NOT cause a 20-point drop!
    const diff = Math.abs(score1150 - score1250);
    expect(diff).toBeLessThan(2.0); // Now it's ~1.3 points instead of 20 points!
    expect(score1150).toBeGreaterThanOrEqual(85);
    expect(score1250).toBeLessThanOrEqual(85);
  });

  it('does not heavily penalize blocking training bots (GPTBot/ClaudeBot) when AI Search bots are allowed', () => {
    const searchAllowedCrawl: CrawlResult = {
      ...baseCrawl,
      robotsTxt: {
        url: 'https://example-trgovina.si/robots.txt',
        found: true,
        gptBotAllowed: false,
        claudeBotAllowed: false,
        perplexityBotAllowed: true,
        googleExtendedAllowed: false,
        oaiSearchBotAllowed: true,
        chatgptUserAllowed: true,
        claudeSearchBotAllowed: true,
        perplexityUserAllowed: true,
        allBotsDisallowed: false,
      },
    };
    const result = TechnicalGeoAnalyzer.analyze(searchAllowedCrawl);
    const botPillar = result.pillars.find((p) => p.id === 'bot_access');
    expect(botPillar?.score).toBeGreaterThanOrEqual(85);
    expect(botPillar?.status).toBe('pass');
  });
});
