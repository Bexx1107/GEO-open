import { describe, it, expect } from 'vitest';
import { FixGenerator } from '../lib/engine/optimizer';
import { GapItem, CrawlResult } from '../lib/types';

describe('FixGenerator', () => {
  const dummyCrawl: CrawlResult = {
    url: 'https://optiweb.com',
    finalUrl: 'https://optiweb.com',
    statusCode: 200,
    wordCount: 850,
    hasSchema: false,
    schemaTypes: [],
    pageTitle: 'Optiweb - Digitalna agencija',
    metaDescription: 'Optiweb je vodilna slovenska agencija za razvoj spletnih trgovin.',
    headings: [
      { tag: 'h1', text: 'Optiweb - Ustvarjamo digitalne zgodbe' },
      { tag: 'h2', text: 'Izdelava spletnih trgovin' },
      { tag: 'h2', text: 'B2B portal rešitve' },
    ],
    headingsCount: 3,
    qaHeadings: [],
    outboundAuthorityLinks: [],
    outboundAuthorityLinksCount: 0,
    hasFaqSection: false,
    hasFreshnessSignal: true,
    hasOpenGraph: true,
    semanticElements: { main: 1, section: 2 },
    imagesTotal: 10,
    imagesWithAlt: 8,
    tablesCount: 0,
    listsCount: 2,
    llmsTxtFound: false,
    llmsTxtUrl: '',
    fetchMethod: 'fetch+cheerio',
    fetchTimeMs: 300,
    responseSizeKb: 50,
    warnings: [],
  };

  it('generates site-specific code snippets and before/after diffs for gaps', () => {
    const gaps: GapItem[] = [
      { category: 'ai_native_features', currentScore: 20, benchmarkScore: 80, gapSize: 60, potentialImpact: 'high' },
      { category: 'llms_txt_readiness', currentScore: 0, benchmarkScore: 80, gapSize: 80, potentialImpact: 'high' },
      { category: 'crawlability', currentScore: 40, benchmarkScore: 80, gapSize: 40, potentialImpact: 'medium' },
      { category: 'direct_answer', currentScore: 30, benchmarkScore: 80, gapSize: 50, potentialImpact: 'high' },
    ];

    const fixes = FixGenerator.generate(gaps, 'sl', {
      brandName: 'Optiweb',
      targetUrl: 'https://optiweb.com',
      location: 'Škofja Loka',
      crawlResult: dummyCrawl,
    });

    expect(fixes.length).toBe(4);

    // Schema fix checks
    const schemaFix = fixes.find((f) => f.category === 'ai_native_features');
    expect(schemaFix).toBeDefined();
    expect(schemaFix?.title).toContain('Optiweb');
    expect(schemaFix?.codeSnippet).toContain('Optiweb');
    expect(schemaFix?.codeSnippet).toContain('https://optiweb.com');
    expect(schemaFix?.codeSnippet).toContain('Škofja Loka');
    expect(schemaFix?.codeSnippet).toContain('Izdelava spletnih trgovin');

    // llms.txt fix checks
    const llmsFix = fixes.find((f) => f.category === 'llms_txt_readiness');
    expect(llmsFix).toBeDefined();
    expect(llmsFix?.codeSnippet).toContain('# Optiweb');
    expect(llmsFix?.codeSnippet).toContain('https://optiweb.com');

    // crawlability fix checks
    const crawlFix = fixes.find((f) => f.category === 'crawlability');
    expect(crawlFix).toBeDefined();
    expect(crawlFix?.codeSnippet).toContain('User-agent: GPTBot');
    expect(crawlFix?.codeSnippet).toContain('optiweb.com/sitemap.xml');

    // direct answer fix checks
    const directFix = fixes.find((f) => f.category === 'direct_answer');
    expect(directFix).toBeDefined();
    expect(directFix?.beforeAfter?.after).toContain('Optiweb');
    expect(directFix?.beforeAfter?.after).toContain('Škofja Loka');
  });
});
