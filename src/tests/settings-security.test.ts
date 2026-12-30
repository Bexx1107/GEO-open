import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { DataStore, AppSettings } from '../lib/db/store';
import { NextRequest } from 'next/server';
import type { UserBranding } from '../lib/types';

const h = vi.hoisted(() => ({
  currentUser: { id: 'usr_admin', name: 'Admin', role: 'admin', plan: 'agency' } as any,
}));

vi.mock('@/lib/auth', () => ({
  getSessionUser: vi.fn(async () => h.currentUser),
  isDedicatedAdminInstance: vi.fn().mockReturnValue(false),
}));

import { GET, POST } from '../app/api/settings/route';

describe('Settings API Key Masking & Tenant Security', () => {
  let mockStore: AppSettings;
  let mockBrandingByUser: Map<string, UserBranding>;

  beforeEach(() => {
    h.currentUser = { id: 'usr_admin', name: 'Admin', role: 'admin', plan: 'agency' };
    mockStore = {
      openaiApiKey: 'sk-proj-supersecretkey1234567890',
      openaiModel: 'gpt-5.4-mini',
      agencyName: 'Global Operator Name',
      agencyTagline: 'Global Operator Tagline',
      agencyEmail: 'admin-secret@operator.si',
    };
    mockBrandingByUser = new Map();
    vi.spyOn(DataStore, 'getSettings').mockImplementation(async () => ({ ...mockStore }));
    vi.spyOn(DataStore, 'saveSettings').mockImplementation(async (newSettings) => {
      mockStore = { ...mockStore, ...newSettings };
    });
    vi.spyOn(DataStore, 'getUserBranding').mockImplementation(async (uid?: string) => {
      return (
        (uid && mockBrandingByUser.get(uid)) || {
          agencyName: '',
          agencyTagline: '',
          agencyWebsite: '',
          agencyEmail: '',
          agencyLogoUrl: '',
        }
      );
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('masks secret API keys on GET for admin', async () => {
    const req = new NextRequest('http://localhost:3000/api/settings');
    const res = await GET(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.settings).toBeDefined();
    expect(data.settings.openaiApiKey).not.toContain('supersecretkey');
    expect(data.settings.openaiApiKey).toContain('••••••••');
    expect(data.settings.hasOpenaiApiKey).toBe(true);
  });

  it('does not overwrite existing key when admin saves masked key', async () => {
    const originalSecret = 'sk-proj-my-original-safe-key-9999';
    mockStore.openaiApiKey = originalSecret;

    const req = new NextRequest('http://localhost:3000/api/settings', {
      method: 'POST',
      body: JSON.stringify({
        openaiApiKey: 'sk-••••••••9999',
        agencyName: 'Updated Agency Test',
      }),
    });

    const postRes = await POST(req);
    expect(postRes.status).toBe(200);
    expect(mockStore.openaiApiKey).toBe(originalSecret);
    expect(mockStore.agencyName).toBe('Updated Agency Test');
  });

  it('blocks non-admin members from POST /api/settings (403) and merges only their own branding on GET', async () => {
    h.currentUser = {
      id: 'usr_agency_member',
      name: 'Kokos Member',
      role: 'member',
      plan: 'agency',
    };
    mockBrandingByUser.set('usr_agency_member', {
      agencyName: 'Kokos Agency',
      agencyTagline: 'Performance GEO',
      agencyWebsite: 'https://kokos.si',
      agencyEmail: 'hello@kokos.si',
      agencyLogoUrl: '',
    });

    // GET must show member's own branding and NEVER leak operator settings/keys
    const getRes = await GET(new NextRequest('http://localhost:3000/api/settings'));
    expect(getRes.status).toBe(200);
    const getData = await getRes.json();
    expect(getData.isAdmin).toBe(false);
    expect(getData.settings.agencyName).toBe('Kokos Agency');
    expect(getData.settings.openaiApiKey).toBeUndefined();

    // Non-agency member gets neutral empty branding (NEVER operator's global settings)
    h.currentUser = { id: 'usr_basic', name: 'Basic', role: 'member', plan: 'individual' };
    const getBasic = await GET(new NextRequest('http://localhost:3000/api/settings'));
    const basicData = await getBasic.json();
    expect(basicData.settings.agencyName).toBe('');
    expect(basicData.settings.agencyEmail).toBe('');

    // POST /api/settings must return 403 for all non-admins
    const postRes = await POST(
      new NextRequest('http://localhost:3000/api/settings', {
        method: 'POST',
        body: JSON.stringify({
          agencyName: 'Hijacked',
          openaiApiKey: 'sk-hacker',
        }),
      })
    );
    expect(postRes.status).toBe(403);
    expect(mockStore.openaiApiKey).toBe('sk-proj-supersecretkey1234567890');
  });
});
