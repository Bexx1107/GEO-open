import { describe, it, expect } from 'vitest';
import { isExternalWebCitation, cleanCitationDomain, buildBrandOverview } from '../lib/analytics/aggregate';
import { GEOScoreResult, CompanyProfile } from '../lib/types';

describe('Citation Sources Filtering & Normalization', () => {
  it('rejects footnote numbers, brackets, and invalid non-domain markers', () => {
    const invalidCitations = [
      '[1]',
      '[3]',
      '[13]',
      '[4]',
      '1',
      '3',
      '13',
      '4',
      '(1)',
      '(13)',
      'ref1',
      'footnote1',
      'vir1',
      'viri',
      'undefined',
      'null',
      'none',
      'n/a',
      '127.0.0.1',
      '192.168.1.1',
      'localhost',
      'http://localhost:3000',
      'http://1',
    ];

    for (const c of invalidCitations) {
      expect(isExternalWebCitation(c), `Expected "${c}" to be rejected`).toBe(false);
      expect(cleanCitationDomain(c), `Expected cleanCitationDomain("${c}") to be null`).toBeNull();
    }
  });

  it('rejects internal AI search and cloud proxy domains', () => {
    const internalCitations = [
      'vertexaisearch.cloud.google.com',
      'https://vertexaisearch.cloud.google.com/grounding-api/v1',
      'googleapis.com',
      'https://www.googleapis.com',
      'googleusercontent.com',
      'gstatic.com',
      'google.com',
      'www.google.com',
      'openai.com',
      'api.openai.com',
      'chatgpt.com',
      'https://chatgpt.com',
      'anthropic.com',
      'claude.ai',
      'perplexity.ai',
    ];

    for (const c of internalCitations) {
      expect(isExternalWebCitation(c), `Expected "${c}" to be rejected as internal/proxy`).toBe(false);
      expect(cleanCitationDomain(c)).toBeNull();
    }
  });

  it('accepts genuine third-party web domains and URLs', () => {
    const validCitations = [
      'ikea.com',
      'https://www.ikea.com/si/sl/pohistvo',
      'svetpohistva.si',
      'https://svetpohistva.si/dnevne-sobe',
      'letakonosa.si',
      'salonpohistva.si',
      'smigoc.si',
      'moemax.si',
      'ceneje.si',
      'mimovrste.com',
      'slo-tech.com',
      'sub.example.co.uk',
    ];

    for (const c of validCitations) {
      expect(isExternalWebCitation(c), `Expected "${c}" to be accepted`).toBe(true);
      expect(cleanCitationDomain(c)).not.toBeNull();
    }

    expect(cleanCitationDomain('https://www.ikea.com/si/sl/pohistvo')).toBe('ikea.com');
    expect(cleanCitationDomain('[ikea.com]')).toBe('ikea.com');
    expect(cleanCitationDomain('https://svetpohistva.si/')).toBe('svetpohistva.si');
  });

  it('filters out bogus footnote numbers from audit topCitedSources in buildBrandOverview', () => {
    const mockAudit: GEOScoreResult = {
      id: 'audit-test-hn',
      targetUrl: 'https://harveynorman.si',
      brandName: 'Harvey Norman',
      cleanDomain: 'harveynorman.si',
      geoScore: 78,
      categoryScores: {} as any,
      pillarScores: {} as any,
      gaps: [],
      strengths: [],
      observations: [],
      topCitedSources: [
        { domain: '[1]', count: 6, category: 'other' },
        { domain: '[13]', count: 4, category: 'other' },
        { domain: '[3]', count: 3, category: 'other' },
        { domain: '[4]', count: 2, category: 'other' },
        { domain: 'ikea.com', count: 12, category: 'competitor_site' },
        { domain: 'svetpohistva.si', count: 9, category: 'competitor_site' },
        { domain: 'vertexaisearch.cloud.google.com', count: 15, category: 'other' },
        { domain: 'letakonosa.si', count: 5, category: 'authority_directory' },
      ],
      createdAt: new Date().toISOString(),
      measurableObservations: 8,
    };

    const mockCompany: CompanyProfile = {
      id: 'hn-id',
      name: 'Harvey Norman',
      domain: 'harveynorman.si',
      cleanDomain: 'harveynorman.si',
      industry: 'Pohištvo in tehnika',
      canonicalQueries: [],
      competitors: ['ikea.com', 'svetpohistva.si'],
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const overview = buildBrandOverview(mockAudit, [mockAudit], mockCompany);
    expect(overview).not.toBeNull();

    const resultDomains = overview!.citedSources.map((s) => s.domain);
    expect(resultDomains).not.toContain('[1]');
    expect(resultDomains).not.toContain('[13]');
    expect(resultDomains).not.toContain('[3]');
    expect(resultDomains).not.toContain('[4]');
    expect(resultDomains).not.toContain('vertexaisearch.cloud.google.com');

    // Only genuine web domains
    expect(resultDomains).toEqual(['ikea.com', 'svetpohistva.si', 'letakonosa.si']);
    expect(overview!.citedSources[0].count).toBe(12);
  });
});
