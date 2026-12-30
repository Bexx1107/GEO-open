import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { AgencyDashboard } from '../components/agency/agency-dashboard';
import { CompanyProfile, GEOScoreResult } from '../lib/types';

describe('AgencyDashboard Tabs & Headers', () => {
  const mockCompanies: CompanyProfile[] = [
    {
      id: 'cmp_1',
      name: 'Harvey Norman',
      domain: 'harveynorman.si',
      targetUrl: 'https://harveynorman.si',
      industry: 'Retail',
      location: 'Ljubljana',
      locale: 'sl',
      competitors: ['Big Bang'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ];

  const mockAudits: GEOScoreResult[] = [
    {
      id: 'aud_1',
      companyId: 'cmp_1',
      brandName: 'Harvey Norman',
      url: 'https://harveynorman.si',
      geoScore: 78,
      status: 'completed',
      createdAt: new Date().toISOString(),
      engineScores: { chatgpt: 80, gemini: 75 },
      queries: [{ query: 'kopalniško pohištvo', intent: 'commercial', engineResults: {} }],
      competitorScores: {},
      recommendations: [],
    } as any,
  ];

  it('renders settings tab with dedicated header and without site-adding buttons for active subscriber', () => {
    const html = renderToString(
      <AgencyDashboard
        audits={mockAudits}
        companies={mockCompanies}
        tab="agency_settings"
        currentUser={{ id: 'usr_1', name: 'Test User', plan: 'individual', maxSites: 3, hasActiveSubscription: true }}
        onSelectCompany={() => {}}
      />
    );

    // Has Settings header
    expect(html).toContain('Nastavitve računa in naročnine');
    expect(html).toContain('Naročnina aktivna');
    // Does NOT have Moje spletne strani or site add button
    expect(html).not.toContain('Moje spletne strani');
    expect(html).not.toContain('Novo spletno mesto');
    expect(html).not.toContain('Iskanje spletnih mest');
  });

  it('renders settings tab with free trial badge and activate CTA for unpaid trial users', () => {
    const html = renderToString(
      <AgencyDashboard
        audits={mockAudits}
        companies={mockCompanies}
        tab="agency_settings"
        currentUser={{ id: 'usr_trial', name: 'Trial User', plan: 'individual', maxSites: 3 }}
        onSelectCompany={() => {}}
      />
    );

    expect(html).toContain('Nastavitve računa in naročnine');
    expect(html).toContain('Brezplačni preizkus (150 kreditov)');
    expect(html).toContain('Aktiviraj naročnino');
  });

  it('renders scans tab with dedicated scan history archive and search', () => {
    const html = renderToString(
      <AgencyDashboard
        audits={mockAudits}
        companies={mockCompanies}
        tab="agency_scans"
        currentUser={{ id: 'usr_1', name: 'Test User', plan: 'individual', maxSites: 3 }}
        onSelectCompany={() => {}}
      />
    );

    // Has Scans header
    expect(html).toContain('Zgodovina analiz');
    expect(html).toContain('1 analiza');
    expect(html).toContain('Arhiv vseh skeniranj');
    expect(html).toContain('Iskanje analiz…');
    expect(html).toContain('Odpri analizo →');
    // Does NOT have site-adding button or Moje spletne strani
    expect(html).not.toContain('Moje spletne strani');
    expect(html).not.toContain('Novo spletno mesto');
  });

  it('renders overview tab with site-adding capabilities', () => {
    const html = renderToString(
      <AgencyDashboard
        audits={mockAudits}
        companies={mockCompanies}
        tab="agency_overview"
        currentUser={{ id: 'usr_1', name: 'Test User', plan: 'individual', maxSites: 3, hasActiveSubscription: true }}
        onSelectCompany={() => {}}
        onAddNewSite={() => {}}
      />
    );

    // Has Overview header
    expect(html).toContain('Moje spletne strani');
    expect(html).toContain('Paket Štart');
    expect(html).toContain('Novo spletno mesto');
    expect(html).toContain('Iskanje spletnih mest…');
  });

  it('renders canceled subscription with 12-month bonus validity and never shows active green trial', () => {
    const oldCreated = new Date(Date.now() - 54 * 24 * 60 * 60 * 1000).toISOString();
    const html = renderToString(
      <AgencyDashboard
        audits={mockAudits}
        companies={mockCompanies}
        tab="agency_settings"
        currentUser={{
          id: 'usr_canceled_bonus',
          name: 'Canceled User',
          plan: 'agency',
          maxSites: 10,
          subscriptionStatus: 'canceled',
          spendLimitUsd: 0,
          currentSpendUsd: 8.104,
          bonusBalanceUsd: 2.5409,
          remainingUsd: 2.5409,
          createdAt: oldCreated,
        }}
        onSelectCompany={() => {}}
      />
    );

    expect(html).toContain('Preklicana naročnina');
    expect(html).toContain('dokupljeni / bonus krediti (veljajo 12 mesecev)');
    expect(html).not.toContain('Brezplačni preizkus (150 kreditov)');
    expect(html).not.toContain('velja 1 mesec (do ');
  });

  it('renders expired >30d trial status instead of active trial badge', () => {
    const expiredCreated = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString();
    const html = renderToString(
      <AgencyDashboard
        audits={mockAudits}
        companies={mockCompanies}
        tab="agency_settings"
        currentUser={{
          id: 'usr_expired_trial',
          name: 'Expired Trial User',
          plan: 'individual',
          maxSites: 1,
          subscriptionStatus: 'trialing',
          spendLimitUsd: 0,
          currentSpendUsd: 0.25,
          bonusBalanceUsd: 0,
          createdAt: expiredCreated,
        }}
        onSelectCompany={() => {}}
      />
    );

    expect(html).toContain('Preizkus potekel');
    expect(html).not.toContain('Brezplačni preizkus (150 kreditov)');
  });
});
