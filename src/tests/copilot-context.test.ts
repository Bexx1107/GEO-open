import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildCopilotContext } from '../lib/copilot/context';
import { CopilotMarkdown } from '../components/geo-copilot/copilot-markdown';
import { CompanyProfile, GEOScoreResult } from '../lib/types';

function makeAudit(overrides: Partial<GEOScoreResult>): GEOScoreResult {
  return {
    id: 'audit_1',
    targetUrl: 'https://geoo.si/',
    brandName: 'Geoo',
    industry: 'AI / GEO SaaS',
    location: 'Slovenija',
    locale: 'sl',
    timestamp: '2026-11-13T21:25:08.432Z',
    geoScore: 47.8,
    grade: 'D',
    citationRate: 45,
    engineCoverage: 60,
    citationQuality: 50,
    competitiveStanding: 40,
    shareOfModel: 33.3,
    sourceCitationRate: 20,
    competitorLeaderboard: [
      {
        name: 'CompetitorX',
        mentions: 10,
        shareOfModel: 55,
        avgPosition: 1.5,
        bestPosition: 1,
        sentimentBreakdown: { positive: 8, neutral: 2, negative: 0 },
        domains: ['competitorx.si'],
        topPrompts: [],
        winRate: 40,
        podiumRate: 80,
        domain: 'competitorx.si',
      },
    ],
    topCitedSources: [
      {
        domain: 'reddit.com',
        count: 3,
        category: 'community',
        url: 'https://reddit.com/r/SEO',
        engines: ['perplexity'],
      },
    ],
    citationGapSummary: 'Potrebna večja prisotnost.',
    confidence: 0.9,
    marginOfError: 5,
    categoryScores: {} as any,
    categories: [],
    gaps: [],
    actionPlan: [],
    generatedSchema: '',
    llmsTxt: '',
    crawlResult: {
      url: 'https://geoo.si/',
      finalUrl: 'https://geoo.si/',
      statusCode: 200,
      wordCount: 900,
      hasSchema: true,
      schemaTypes: ['SoftwareApplication', 'Organization'],
      pageTitle: 'Geoo',
      metaDescription: 'GEO',
      headings: [],
      headingsCount: 5,
      qaHeadings: [],
      outboundAuthorityLinks: [],
      outboundAuthorityLinksCount: 2,
      hasFaqSection: true,
      hasFreshnessSignal: true,
      hasOpenGraph: true,
      semanticElements: {},
      imagesTotal: 3,
      imagesWithAlt: 3,
      tablesCount: 0,
      listsCount: 4,
      llmsTxtFound: true,
      llmsTxtUrl: 'https://geoo.si/llms.txt',
      robotsTxt: {
        found: true,
        url: 'https://geoo.si/robots.txt',
        gptBotAllowed: true,
        claudeBotAllowed: true,
        perplexityBotAllowed: true,
        googleExtendedAllowed: true,
        allBotsDisallowed: false,
      },
      fetchMethod: 'fetch+cheerio',
      fetchTimeMs: 120,
      responseSizeKb: 42,
      warnings: [],
    },
    technicalGeoScore: 82,
    observations: [
      {
        engine: 'chatgpt',
        promptText: 'Najboljše GEO orodje v Sloveniji',
        intent: 'commercial',
        cited: true,
        isSourceCitation: false,
        position: 2,
        citationType: 'mentioned',
        sentiment: 'positive',
        detectionReason: 'Omenjen',
        confidence: 0.9,
        matchedSpan: 'Geoo',
        hedgePhraseFound: null,
        status: 'success',
        text: 'Geoo.si je napredno orodje za sledenje citiranosti v AI iskalnikih.',
        competitorsFound: [{ name: 'CompetitorX', position: 1 }],
        citedSources: [],
      },
    ],
    spendBreakdown: [],
    totalSpendUsd: 0.58,
    promptsUsed: 15,
    enginesUsed: ['chatgpt'],
    isMock: false,
    ...overrides,
  };
}

describe('Copilot Cross-Scan Context & Markdown Rendering', () => {
  it('resolves latest company scan, brandProfile fallback, multi-scan history, and user portfolio when client currentAudit is null', () => {
    const companies: CompanyProfile[] = [
      {
        id: 'cmp_geoo',
        name: 'Geoo',
        domain: 'geoo.si',
        industry: 'GEO SaaS',
        location: 'Slovenija',
        seoKeywords: ['GEO', 'AI vidnost'],
        createdAt: '2026-10-10T10:00:00Z',
        updatedAt: '2026-11-13T21:25:00Z',
      },
      {
        id: 'cmp_other',
        name: 'Snow Monkey',
        domain: 'snowmonkey.com',
        industry: 'Termo stekleničke',
        location: 'Slovenija',
        createdAt: '2026-11-14T07:00:00Z',
        updatedAt: '2026-11-14T07:00:00Z',
      },
    ];

    const latestWithoutBp = makeAudit({
      id: 'audit_latest',
      companyId: 'cmp_geoo',
      timestamp: '2026-11-14T10:00:00.000Z',
      geoScore: 47.8,
      brandProfile: undefined,
    });

    const olderWithBp = makeAudit({
      id: 'audit_older',
      companyId: 'cmp_geoo',
      timestamp: '2026-11-13T20:22:00.000Z',
      geoScore: 39.4,
      brandProfile: {
        summaryNarrative: 'Geoo je prepoznan kot pionir za GEO.',
        categoryDimensions: ['Vidnost'],
        brandDimensionScores: { Vidnost: 65 },
        topAttributes: [],
        objections: [],
        perceptionGap: {
          claimedStrengths: ['Slovenski GEO'],
          aiActualStrengths: ['AI analiza'],
          unrecognizedStrengths: [],
          gapSummary: 'Majhen razkorak.',
        },
        competitorsBenchmark: [],
      },
    });

    const otherCompanyAudit = makeAudit({
      id: 'audit_snow',
      companyId: 'cmp_other',
      targetUrl: 'https://snowmonkey.com/',
      brandName: 'Snow Monkey',
      timestamp: '2026-11-14T07:30:00.000Z',
      geoScore: 50.4,
    });

    const ctx = buildCopilotContext({
      // Simulates BrandDashboard when currentAudit is null (no &auditId in URL)
      auditSnapshot: {
        id: undefined,
        companyId: 'cmp_geoo',
        brandName: 'Geoo',
        targetUrl: 'geoo.si',
        geoScore: undefined,
        sampleObservations: [],
      },
      activeCompany: companies[0],
      userAudits: [olderWithBp, otherCompanyAudit, latestWithoutBp],
      userCompanies: companies,
    });

    expect(ctx.primaryAudit?.id).toBe('audit_latest');
    expect(ctx.geoScore).toBe(47.8);
    expect(ctx.companyAudits.map((a) => a.id)).toEqual(['audit_latest', 'audit_older']);
    expect(ctx.brandProfile?.summaryNarrative).toContain('pionir');
    expect(ctx.technicalDetailsFormatted).toContain('llms.txt: NAJDEN');
    expect(ctx.companyScanHistoryFormatted).toContain('+8.4 vs prejšnji');
    expect(ctx.userPortfolioFormatted).toContain('Snow Monkey (snowmonkey.com');
    expect(ctx.observationsFormatted).toContain('Najboljše GEO orodje v Sloveniji');
  });

  it('renders fenced markdown/txt code blocks cleanly without stray inline backticks', () => {
    const html = renderToStaticMarkup(
      React.createElement(CopilotMarkdown, {
        content: [
          'Dodajte naslednje vrstice:',
          '',
          '```txt',
          'User-agent: GPTBot',
          'Allow: /',
          '```',
          '',
          'In uporabite `llms.txt`.',
        ].join('\n'),
      })
    );

    expect(html).toContain('<pre');
    expect(html).toContain('User-agent: GPTBot');
    expect(html).toContain('Allow: /');
    expect(html).toContain('<code');
    expect(html).toContain('llms.txt');
    expect(html).not.toContain('`txt');
  });
});
