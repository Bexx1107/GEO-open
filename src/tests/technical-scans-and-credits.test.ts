import { describe, it, expect } from 'vitest';
import {
  isTechnicalOnlyScan,
  buildAgencyOverview,
  buildBrandOverview,
} from '../lib/analytics/aggregate';
import type { GEOScoreResult, CompanyProfile } from '../lib/types';

describe('Technical-Only Scans Separation & Credits Analytics', () => {
  const mockCompanyFull: CompanyProfile = {
    id: 'cmp_full',
    name: 'Harvey Norman',
    domain: 'harveynorman.si',
    targetUrl: 'https://harveynorman.si',
    industry: 'Trgovina',
    location: 'Ljubljana',
    locale: 'sl',
    competitors: ['Big Bang'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const mockCompanyTechOnly: CompanyProfile = {
    id: 'cmp_tech',
    name: 'Soba App',
    domain: 'soba.app',
    targetUrl: 'https://soba.app',
    industry: 'Mobilne aplikacije',
    location: 'Ljubljana',
    locale: 'sl',
    competitors: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const mockFullAudit: GEOScoreResult = {
    id: 'aud_full_1',
    companyId: 'cmp_full',
    brandName: 'Harvey Norman',
    targetUrl: 'https://harveynorman.si',
    timestamp: '2026-09-20T10:00:00Z',
    geoScore: 54.4,
    grade: 'C',
    measurableObservations: 12,
    unknownObservations: 0,
    scoreCompleteness: 1.0,
    confidence: 0.92,
    marginOfError: 1.2,
    citationRate: 58.3,
    engineCoverage: 100,
    shareOfModel: 33.3,
    citationQuality: 65,
    competitiveStanding: 50,
    sourceCitationRate: 40,
    categoryScores: {} as any,
    categories: [] as any,
    gaps: [],
    actionPlan: [] as any,
    competitorLeaderboard: [],
    observations: [
      {
        engine: 'chatgpt',
        promptId: 'p1',
        promptText: 'kakovostna bela tehnika',
        text: 'Priporočamo Harvey Norman in Big Bang.',
        isMentioned: true,
        sentiment: 'positive',
        position: 1,
        citationType: 'mentioned',
        sources: ['https://harveynorman.si'],
      },
    ],
  } as unknown as GEOScoreResult;

  const mockTechOnlyAudit: GEOScoreResult = {
    id: 'aud_tech_1',
    companyId: 'cmp_tech',
    brandName: 'Soba App',
    targetUrl: 'https://soba.app',
    timestamp: '2026-09-21T10:00:00Z',
    geoScore: 58.0, // Has a higher on-page technical score
    grade: 'C',
    measurableObservations: 0, // 0 AI engine searches!
    unknownObservations: 0,
    scoreCompleteness: 0,
    confidence: 0.5,
    marginOfError: 7.5,
    citationRate: 0,
    engineCoverage: 0,
    shareOfModel: 0,
    citationQuality: 0,
    competitiveStanding: 0,
    sourceCitationRate: 0,
    categoryScores: {} as any,
    categories: [] as any,
    gaps: [],
    actionPlan: [] as any,
    competitorLeaderboard: [],
    observations: [], // No AI observations
  } as unknown as GEOScoreResult;

  it('correctly detects whether an audit is technical-only or full AI', () => {
    expect(isTechnicalOnlyScan(mockTechOnlyAudit)).toBe(true);
    expect(isTechnicalOnlyScan(mockFullAudit)).toBe(false);
    expect(isTechnicalOnlyScan(null)).toBe(false);
  });

  it('ensures full AI audits rank first and technical-only scans do not steal #1 rank', () => {
    const overview = buildAgencyOverview(
      [mockFullAudit, mockTechOnlyAudit],
      [mockCompanyFull, mockCompanyTechOnly]
    );

    const clientFull = overview.clients.find((c) => c.companyId === 'cmp_full')!;
    const clientTech = overview.clients.find((c) => c.companyId === 'cmp_tech')!;

    expect(clientFull.isTechnicalOnly).toBe(false);
    expect(clientFull.scanType).toBe('full');
    expect(clientFull.rank).toBe(1); // Harvey Norman holds #1 rank

    expect(clientTech.isTechnicalOnly).toBe(true);
    expect(clientTech.scanType).toBe('technical_only');
    expect(clientTech.rank).toBe(0); // Not assigned a top AI leaderboard rank

    // Top performer must be Harvey Norman, NOT Soba App
    expect(overview.kpis.topPerformer).toBeDefined();
    expect(overview.kpis.topPerformer?.name).toBe('Harvey Norman');
    expect(overview.kpis.topPerformer?.score).toBe(54.4);

    // Leaderboard must only contain full AI scored clients
    expect(overview.leaderboard.length).toBe(1);
    expect(overview.leaderboard[0].companyId).toBe('cmp_full');
  });

  it('propagates isTechnicalOnly to buildBrandOverview for appropriate UI rendering', () => {
    const brandOverviewTech = buildBrandOverview(
      mockTechOnlyAudit,
      [mockTechOnlyAudit],
      mockCompanyTechOnly
    );
    expect(brandOverviewTech).not.toBeNull();
    expect(brandOverviewTech?.isTechnicalOnly).toBe(true);

    const brandOverviewFull = buildBrandOverview(
      mockFullAudit,
      [mockFullAudit],
      mockCompanyFull
    );
    expect(brandOverviewFull).not.toBeNull();
    expect(brandOverviewFull?.isTechnicalOnly).toBe(false);
  });

  it('filters out vertexaisearch.cloud.google.com and proxy domains from citedSources', () => {
    const auditWithVertex: GEOScoreResult = {
      ...mockFullAudit,
      topCitedSources: [
        { domain: 'vertexaisearch.cloud.google.com', count: 71, category: 'authority_directory' },
        { domain: 'ikea.com', count: 14, category: 'competitor_site' },
        { domain: 'svetpohistva.si', count: 13, category: 'competitor_site' },
        { domain: 'googleapis.com', count: 5, category: 'other' },
      ],
    };

    const overview = buildBrandOverview(auditWithVertex, [auditWithVertex], mockCompanyFull);
    expect(overview).not.toBeNull();

    const domains = overview!.citedSources.map((s) => s.domain);
    expect(domains).not.toContain('vertexaisearch.cloud.google.com');
    expect(domains).not.toContain('googleapis.com');
    expect(domains).toContain('ikea.com');
    expect(domains).toContain('svetpohistva.si');
    expect(overview!.citedSources[0].domain).toBe('ikea.com');
  });
});
