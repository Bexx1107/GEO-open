import { describe, it, expect } from 'vitest';
import { FactChecker } from '../lib/engine/fact-checker';
import { CitationObservation, CrawlResult } from '../lib/types';

describe('High-Value GEO Agency Features', () => {
  describe('Feature 2: Fact-Check & Hallucination Auditor', () => {
    it('audits AI responses against crawled ground truth and detects verified vs hallucinated claims', () => {
      const mockCrawl = {
        title: 'Harvey Norman Slovenija | Trgovina s pohištvom in tehniko',
        pageTitle: 'Harvey Norman Slovenija | Trgovina s pohištvom in tehniko',
        metaDescription: 'Brezplačna dostava nad 50€. 5 poslovalnic po Sloveniji (Ljubljana, Maribor, Celje, Koper, Novo mesto). Možnost nakupa na obroke do 84 mesecev 1t obrok.',
        h1Tags: ['Harvey Norman'],
        headings: [
          { tag: 'h1', text: 'Harvey Norman' },
          { tag: 'h2', text: 'Pohištvo' },
          { tag: 'h2', text: 'Bela tehnika' },
          { tag: 'h2', text: 'Dostava in obroki' },
        ],
        paragraphs: [
          'Nudimo brezplačno dostavo za naročila nad 50 €.',
          'Hitri kredit in plačilo na obroke preko Leanpay ali Diners do 84 obrokov.',
          'Obiščite nas v poslovalnicah: Ljubljana BTC, Maribor, Celje, Koper in Novo mesto.',
        ],
        links: [],
        wordCount: 500,
        detectedServices: ['Pohištvo', 'Elektronika'],
        rawHtml: '',
      } as unknown as CrawlResult;

      const mockObservations = [
        {
          engine: 'chatgpt',
          promptText: 'Kakšni so pogoji dostave in obrokov pri Harvey Norman?',
          text: 'Harvey Norman omogoča brezplačno dostavo za nakupe nad 50 EUR. Nudijo tudi obročno odplačevanje do 84 obrokov ter imajo fizične poslovalnice v Ljubljani in Mariboru.',
          intent: 'commercial',
          cited: true,
          isSourceCitation: true,
          position: 1,
          citationType: 'absorbed',
          sentiment: 'positive',
          detectionReason: '',
          confidence: 0.9,
          matchedSpan: null,
          hedgePhraseFound: null,
          status: 'ok',
          competitorsFound: [],
          citedSources: [],
        },
        {
          engine: 'perplexity',
          promptText: 'Ali Harvey Norman nudi doživljenjsko garancijo?',
          text: 'Pri Harvey Norman prejmete doživljenjsko garancijo na vse izdelke ter brezplačno dostavo brez omejitev.',
          intent: 'commercial',
          cited: true,
          isSourceCitation: true,
          position: 1,
          citationType: 'absorbed',
          sentiment: 'neutral',
          detectionReason: '',
          confidence: 0.9,
          matchedSpan: null,
          hedgePhraseFound: null,
          status: 'ok',
          competitorsFound: [],
          citedSources: [],
        },
      ] as unknown as CitationObservation[];

      const report = FactChecker.audit(mockObservations, mockCrawl, 'Harvey Norman');

      expect(report).toBeDefined();
      expect(report.totalAudited).toBeGreaterThan(0);
      expect(report.accuracyScore).toBeGreaterThanOrEqual(0);
      expect(report.accuracyScore).toBeLessThanOrEqual(100);

      // Check claims
      const deliveryClaim = report.claims.find((c) => c.category === 'delivery');
      expect(deliveryClaim).toBeDefined();
      expect(deliveryClaim?.status).toBe('verified');

      const installmentClaim = report.claims.find((c) => c.category === 'payments');
      expect(installmentClaim).toBeDefined();
      expect(installmentClaim?.status).toBe('verified');

      // Lifetime warranty wasn't on the site -> should be unverified or hallucination
      const warrantyClaim = report.claims.find((c) => c.category === 'warranty');
      expect(warrantyClaim).toBeDefined();
      expect(['hallucination', 'unverified']).toContain(warrantyClaim?.status);
    });

    it('handles empty crawl or empty observations gracefully', () => {
      const report1 = FactChecker.audit([], null, 'Brand');
      expect(report1.accuracyScore).toBe(100);
      expect(report1.totalAudited).toBe(0);

      const report2 = FactChecker.audit(
        [
          {
            promptText: 'test',
            engine: 'chatgpt',
            text: 'Nekaj brez specifičnih trditev.',
            cited: true,
            position: 1,
            sentiment: 'positive',
          },
        ] as unknown as CitationObservation[],
        null,
        'Brand'
      );
      expect(report2).toBeDefined();
    });
  });

  describe('Feature 4: GA4 AI Referral Tracking Regex', () => {
    const GA4_AI_REGEX = '^(.*(chatgpt\\.com|openai\\.com|perplexity\\.ai|claude\\.ai|copilot\\.microsoft\\.com|gemini\\.google\\.com|search\\.brave\\.com|you\\.com).*)$';
    const regex = new RegExp(GA4_AI_REGEX, 'i');

    it('matches all major AI search referral sources', () => {
      const validSources = [
        'chatgpt.com',
        'https://chatgpt.com/',
        'ios.chatgpt.com',
        'openai.com',
        'auth.openai.com/referral',
        'perplexity.ai',
        'www.perplexity.ai',
        'claude.ai',
        'copilot.microsoft.com',
        'gemini.google.com',
        'search.brave.com',
        'you.com',
      ];

      for (const source of validSources) {
        expect(regex.test(source)).toBe(true);
      }
    });

    it('rejects standard organic search and social media', () => {
      const invalidSources = [
        'google.com',
        'bing.com',
        'facebook.com',
        'instagram.com',
        'linkedin.com',
        'siol.net',
        '24ur.com',
        'direct',
        '(none)',
      ];

      for (const source of invalidSources) {
        expect(regex.test(source)).toBe(false);
      }
    });
  });
});
