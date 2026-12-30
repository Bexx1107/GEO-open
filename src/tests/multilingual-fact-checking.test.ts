import { describe, it, expect } from 'vitest';
import { FactChecker } from '../lib/engine/fact-checker';
import { CrawlResult, CitationObservation } from '../lib/types';

describe('Multilingual Fact-Checking Engine', () => {
  const baseCrawlResult: CrawlResult = {
    url: 'https://techmart-global.com',
    finalUrl: 'https://techmart-global.com',
    statusCode: 200,
    wordCount: 800,
    hasSchema: true,
    schemaTypes: ['Store', 'FAQPage'],
    pageTitle: 'TechMart Global | Leading Electronics and Gadgets',
    metaDescription: 'Free shipping over $50. All products include a 2-year warranty with 30-day returns. Visit our flagship store locations in New York and Chicago.',
    headings: [
      { tag: 'h1', text: 'TechMart Global - Premier Consumer Tech' },
      { tag: 'h2', text: 'Fast Worldwide Delivery & Free Shipping Over $50' },
      { tag: 'h2', text: 'Flexible Installments with PayPal and Klarna' },
    ],
    headingsCount: 3,
    qaHeadings: [],
    outboundAuthorityLinks: [],
    outboundAuthorityLinksCount: 0,
    hasFaqSection: true,
    hasFreshnessSignal: true,
    hasOpenGraph: true,
    semanticElements: {},
    imagesTotal: 10,
    imagesWithAlt: 10,
    tablesCount: 2,
    listsCount: 5,
    llmsTxtFound: true,
    llmsTxtUrl: 'https://techmart-global.com/llms.txt',
    fetchMethod: 'fetch+cheerio',
    fetchTimeMs: 300,
    responseSizeKb: 45,
    warnings: [],
  };

  it('verifies English delivery claims matching the crawl result', () => {
    const observation: CitationObservation = {
      engine: 'chatgpt',
      promptText: 'Where can I buy electronics online with free delivery?',
      intent: 'commercial',
      cited: true,
      isSourceCitation: true,
      position: 1,
      citationType: 'absorbed',
      sentiment: 'positive',
      detectionReason: 'Recommended brand',
      confidence: 0.95,
      matchedSpan: 'TechMart Global offers free shipping for orders over $50.',
      hedgePhraseFound: null,
      status: 'success',
      text: 'TechMart Global is an established tech retailer that provides free shipping on orders over $50.',
      competitorsFound: [],
      citedSources: [],
    };

    const report = FactChecker.audit({
      crawlResult: baseCrawlResult,
      observations: [observation],
      brandName: 'TechMart Global',
    });

    expect(report.totalAudited).toBeGreaterThan(0);
    const delClaim = report.claims.find((c) => c.category === 'delivery');
    expect(delClaim).toBeDefined();
    expect(delClaim?.status).toBe('verified');
  });

  it('detects installments and warranty claims in English text', () => {
    const observation: CitationObservation = {
      engine: 'perplexity',
      promptText: 'What payment options does TechMart Global offer?',
      intent: 'commercial',
      cited: true,
      isSourceCitation: true,
      position: 1,
      citationType: 'absorbed',
      sentiment: 'positive',
      detectionReason: 'Recommended',
      confidence: 0.95,
      matchedSpan: 'PayPal and Klarna financing plans',
      hedgePhraseFound: null,
      status: 'success',
      text: 'You can purchase using flexible installment plans via PayPal and Klarna. All items come with a 2-year warranty.',
      competitorsFound: [],
      citedSources: [],
    };

    const report = FactChecker.audit({
      crawlResult: baseCrawlResult,
      observations: [observation],
      brandName: 'TechMart Global',
    });

    const payClaim = report.claims.find((c) => c.category === 'payments');
    expect(payClaim).toBeDefined();
    expect(payClaim?.status).toBe('verified');

    const warClaim = report.claims.find((c) => c.category === 'warranty');
    expect(warClaim).toBeDefined();
    expect(warClaim?.status).toBe('verified');
  });

  it('ignores competitor delivery claims and only audits statements about the target brand', () => {
    const multiBrandObservation: CitationObservation = {
      engine: 'perplexity',
      promptText: 'Kje kupiti sedežno garnituro v Sloveniji?',
      intent: 'discovery',
      cited: true,
      isSourceCitation: false,
      position: 2,
      citationType: 'mentioned',
      sentiment: 'positive',
      detectionReason: 'Recommended brand',
      confidence: 0.9,
      matchedSpan: 'Harvey Norman',
      hedgePhraseFound: null,
      status: 'success',
      text: `1. Lesnina XXXL: Ponuja brezplačno dostavo za naročila nad 50 EUR.
2. Harvey Norman: Ponuja možnost obročnega plačila prek Leanpay in Diners kartic. Obiščete lahko njihov salon v BTC Ljubljana.`,
      competitorsFound: [{ name: 'Lesnina XXXL', position: 1 }],
      citedSources: [],
    };

    const crawlResult: CrawlResult = {
      ...baseCrawlResult,
      pageTitle: 'Harvey Norman Slovenija',
      metaDescription: 'Vse za dom. Možnost plačila na obroke z Leanpay. Salon v BTC Ljubljana.',
    };

    const report = FactChecker.audit({
      crawlResult,
      observations: [multiBrandObservation],
      brandName: 'Harvey Norman',
    });

    // Lesnina's free shipping claim should NOT be falsely evaluated against Harvey Norman!
    const delClaim = report.claims.find((c) => c.category === 'delivery');
    expect(delClaim).toBeUndefined();

    // Harvey Norman's payment and physical location claims SHOULD be audited and verified
    const payClaim = report.claims.find((c) => c.category === 'payments');
    expect(payClaim).toBeDefined();
    expect(payClaim?.status).toBe('verified');

    const locClaim = report.claims.find((c) => c.category === 'locations');
    expect(locClaim).toBeDefined();
    expect(locClaim?.status).toBe('verified');

    // Hallucination count should be 0 and summary should clearly praise 0 hallucinations
    expect(report.hallucinationCount).toBe(0);
    expect(report.summary).toContain('0 halucinacij');
  });
});
