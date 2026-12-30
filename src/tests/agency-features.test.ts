import { describe, it, expect } from 'vitest';
import { DataStore } from '../lib/db/store';
import { AGENCY_QUERY_BUNDLES, buildBundlePrompts } from '../lib/engine/query-bundles';
import { CompanyProfile } from '../lib/types';

describe('Agency OS & Multi-Client Features', () => {
  it('loads seeded default company profiles', async () => {
    const companies = await DataStore.getCompanies();
    expect(Array.isArray(companies)).toBe(true);
    expect(companies.length).toBeGreaterThanOrEqual(3);

    const hn = companies.find((c) => c.id === 'cmp_harvey_norman');
    expect(hn).toBeDefined();
    expect(hn?.name).toBe('Harvey Norman');
    expect(hn?.domain).toBe('harveynorman.si');
    expect(hn?.competitors).toContain('Big Bang');
  });

  it('can save and retrieve a new client company profile', async () => {
    const testCompany: CompanyProfile = {
      id: 'cmp_test_agency_client',
      name: 'Test Agency Naročnik',
      domain: 'test-narocnik.si',
      targetUrl: 'https://test-narocnik.si',
      industry: 'B2B IT Rešitve',
      location: 'Ljubljana',
      locale: 'sl',
      competitors: ['Rival 1', 'Rival 2'],
      notes: 'Agency test client profile',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await DataStore.saveCompany(testCompany);
    const retrieved = await DataStore.getCompanyById('cmp_test_agency_client');
    expect(retrieved).toBeDefined();
    expect(retrieved?.name).toBe('Test Agency Naročnik');
    expect(retrieved?.competitors.length).toBe(2);

    // Clean up
    await DataStore.deleteCompany('cmp_test_agency_client');
    expect(await DataStore.getCompanyById('cmp_test_agency_client')).toBeNull();
  });

  it('generates calibrated query archetype bundles with unbranded RAW and branded reputation queries', () => {
    expect(AGENCY_QUERY_BUNDLES.length).toBe(5);

    // E-commerce bundle is 100% unbranded RAW discovery
    const ecommerceQueries = buildBundlePrompts('ecommerce', 'Harvey Norman', 'Ljubljana / Slovenija', 'harveynorman.si');
    expect(ecommerceQueries.length).toBe(15);
    expect(ecommerceQueries.some((q) => q.promptText.includes('Harvey Norman'))).toBe(false);

    // B2B bundle is 100% unbranded RAW discovery
    const b2bQueries = buildBundlePrompts('b2b_services', 'Optiweb', 'Škofja Loka', 'optiweb.com');
    expect(b2bQueries.length).toBe(15);
    expect(b2bQueries.some((q) => q.promptText.includes('Optiweb'))).toBe(false);

    // Reputation & Trust bundle uses branded due diligence queries
    const repQueries = buildBundlePrompts('reputation_trust', 'Harvey Norman', 'Ljubljana / Slovenija', 'harveynorman.si');
    expect(repQueries.length).toBe(15);
    expect(repQueries.some((q) => q.promptText.includes('Harvey Norman'))).toBe(true);
  });

  it('calculates rank drift between two historical audits', () => {
    const drift = DataStore.calculateRankDrift(
      {
        observations: [
          {
            promptText: 'Kje kupiti prenosnik?',
            engine: 'chatgpt',
            position: 3,
            cited: true,
          } as any,
          {
            promptText: 'Ocene trgovin',
            engine: 'chatgpt',
            position: 2,
            cited: true,
          } as any,
        ],
      } as any,
      {
        observations: [
          {
            promptText: 'Kje kupiti prenosnik?',
            engine: 'chatgpt',
            position: 1, // improved from 3 to 1
            cited: true,
          } as any,
          {
            promptText: 'Ocene trgovin',
            engine: 'chatgpt',
            position: null, // lost citation
            cited: false,
          } as any,
        ],
      } as any
    );

    expect(drift.length).toBe(2);
    const improved = drift.find((d) => d.promptText.includes('Kje kupiti'));
    expect(improved?.type).toBe('improved');
    expect(improved?.previousPosition).toBe(3);
    expect(improved?.currentPosition).toBe(1);

    const lost = drift.find((d) => d.promptText.includes('Ocene trgovin'));
    expect(lost?.type).toBe('lost_citation');
  });

  it('calculates spending analytics with brand cost allocation', async () => {
    const analytics = await DataStore.getSpendingAnalytics();
    expect(analytics).toBeDefined();
    expect(typeof analytics.allTimeCostUsd).toBe('number');
    expect(analytics.byEngine).toBeDefined();
    expect(analytics.byBrand).toBeDefined();
  });

  it('configures 2026 default AI models accurately', async () => {
    const { DEFAULT_MODELS } = await import('../lib/engine/orchestrator');
    expect(DEFAULT_MODELS.chatgpt).toBe('gpt-4o-mini');
    expect(DEFAULT_MODELS.claude).toBe('claude-sonnet-5');
    expect(DEFAULT_MODELS.gemini).toBe('gemini-3.6-flash');
    expect(DEFAULT_MODELS.perplexity).toBe('sonar');
    expect(DEFAULT_MODELS.ollama).toBe('glm-5.3-flash:cloud');
  });

  it('supports persisting selectedEngines and savedDepartments on CompanyProfile', async () => {
    const testComp: CompanyProfile = {
      id: 'cmp_test_persistence',
      name: 'Persistence Test',
      domain: 'test-persist.si',
      targetUrl: 'https://test-persist.si',
      industry: 'Testing',
      location: 'Slovenija',
      locale: 'sl',
      competitors: ['Comp A'],
      selectedEngines: ['gemini', 'perplexity', 'chatgpt'], // Claude deselected
      savedDepartments: ['Pohištvo in sedežne garniture', 'Spalnice in ležišča'],
      isDepartmentsLocked: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await DataStore.saveCompany(testComp);
    const retrieved = await DataStore.getCompanyById('cmp_test_persistence');
    expect(retrieved?.selectedEngines).toEqual(['gemini', 'perplexity', 'chatgpt']);
    expect(retrieved?.savedDepartments).toContain('Spalnice in ležišča');

    // Clean up
    await DataStore.deleteCompany('cmp_test_persistence');
  });
});

