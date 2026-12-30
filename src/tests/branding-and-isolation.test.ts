import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import sharp from 'sharp';
import {
  sanitizeRasterImageToPngDataUrl,
  isValidStoredLogoDataUrl,
  MAX_LOGO_UPLOAD_BYTES,
} from '../lib/security/logo-sanitizer';
import { DataStore } from '../lib/db/store';
import type { UserBranding } from '../lib/types';

const h = vi.hoisted(() => ({
  currentUser: null as any,
  queries: [] as { sql: string; params?: any[] }[],
  brandings: new Map<string, UserBranding>(),
  foreignAudit: null as any,
}));

vi.mock('@/lib/auth', () => ({
  getSessionUser: vi.fn(async () => h.currentUser),
  isDedicatedAdminInstance: vi.fn().mockReturnValue(false),
}));

vi.mock('@/lib/db/pool', () => ({
  query: vi.fn(async (sql: string, params?: any[]) => {
    h.queries.push({ sql, params });
    return [];
  }),
  queryOne: vi.fn(async (sql: string, params?: any[]) => {
    h.queries.push({ sql, params });
    return null;
  }),
  withTransaction: vi.fn(),
}));

import { GET as getBranding, POST as postBranding } from '../app/api/branding/route';
import { POST as postProfiling } from '../app/api/audit/profiling/route';

async function makeRealPng(r = 20, g = 80, b = 140): Promise<Buffer> {
  return sharp({
    create: { width: 48, height: 24, channels: 4, background: { r, g, b, alpha: 1 } },
  })
    .png()
    .toBuffer();
}

beforeEach(() => {
  h.currentUser = null;
  h.queries = [];
  h.brandings.clear();
  h.foreignAudit = null;

  vi.spyOn(DataStore, 'getUserBranding').mockImplementation(async (uid?: string) => {
    if (!uid) return { agencyName: '', agencyTagline: '', agencyWebsite: '', agencyEmail: '', agencyLogoUrl: '' };
    return (
      h.brandings.get(uid) || {
        agencyName: '',
        agencyTagline: '',
        agencyWebsite: '',
        agencyEmail: '',
        agencyLogoUrl: '',
      }
    );
  });

  vi.spyOn(DataStore, 'saveUserBranding').mockImplementation(async (uid: string, patch: Partial<UserBranding>) => {
    const prev = await DataStore.getUserBranding(uid);
    const next: UserBranding = {
      agencyName: patch.agencyName !== undefined ? patch.agencyName : prev.agencyName,
      agencyTagline: patch.agencyTagline !== undefined ? patch.agencyTagline : prev.agencyTagline,
      agencyWebsite: patch.agencyWebsite !== undefined ? patch.agencyWebsite : prev.agencyWebsite,
      agencyEmail: patch.agencyEmail !== undefined ? patch.agencyEmail : prev.agencyEmail,
      agencyLogoUrl: patch.agencyLogoUrl !== undefined ? patch.agencyLogoUrl : prev.agencyLogoUrl,
    };
    h.brandings.set(uid, next);
    return next;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Logo & Image Sanitizer', () => {
  it('accepts a valid raster PNG and re-encodes to PNG data URL', async () => {
    const png = await makeRealPng();
    const out = await sanitizeRasterImageToPngDataUrl(png);
    expect(out.dataUrl.startsWith('data:image/png;base64,')).toBe(true);
    expect(out.width).toBe(48);
    expect(out.height).toBe(24);
  });

  it('strips trailing polyglot PHP/script payload appended after a real PNG', async () => {
    const png = await makeRealPng();
    const polyglot = Buffer.concat([png, Buffer.from("<?php system($_GET['c']); ?><script>alert(1)</script>")]);
    const out = await sanitizeRasterImageToPngDataUrl(polyglot);
    const decoded = Buffer.from(out.dataUrl.slice('data:image/png;base64,'.length), 'base64');
    expect(decoded.toString('utf8')).not.toContain('<?php');
    expect(decoded.toString('utf8')).not.toContain('system');
    expect(decoded.toString('utf8')).not.toContain('<script');
  });

  it('rejects raw SVG and HTML/PHP disguised as image extensions', async () => {
    await expect(
      sanitizeRasterImageToPngDataUrl(Buffer.from('<svg onload="alert(1)"><circle r="10"/></svg>'))
    ).rejects.toThrow();
    await expect(
      sanitizeRasterImageToPngDataUrl(Buffer.from('<html><script>alert(1)</script></html>'))
    ).rejects.toThrow();
    await expect(
      sanitizeRasterImageToPngDataUrl(Buffer.from('<?php echo "pwnd"; ?>' + 'A'.repeat(40)))
    ).rejects.toThrow();
  });

  it('rejects oversized buffers > 2 MB', async () => {
    const huge = Buffer.alloc(MAX_LOGO_UPLOAD_BYTES + 1024, 0x89);
    await expect(sanitizeRasterImageToPngDataUrl(huge)).rejects.toThrow(/velikost/i);
  });

  it('validates stored data URLs strictly', async () => {
    const png = await makeRealPng();
    const valid = `data:image/png;base64,${png.toString('base64')}`;
    expect(isValidStoredLogoDataUrl('')).toBe(true);
    expect(isValidStoredLogoDataUrl(valid)).toBe(true);
    expect(isValidStoredLogoDataUrl('https://evil.com/x.png')).toBe(false);
    expect(isValidStoredLogoDataUrl('javascript:alert(1)')).toBe(false);
    expect(isValidStoredLogoDataUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
    expect(isValidStoredLogoDataUrl('data:image/png;base64,Tk9UQVBOR1BBWUxPQUQ=')).toBe(false);
  });
});

describe('/api/branding Tenant Isolation & Plan Gating', () => {
  it('rejects unauthenticated GET and POST with 401', async () => {
    const r1 = await getBranding(new NextRequest('https://geoo.si/api/branding'));
    expect(r1.status).toBe(401);
    const r2 = await postBranding(
      new NextRequest('https://geoo.si/api/branding', {
        method: 'POST',
        body: JSON.stringify({ agencyName: 'X' }),
      })
    );
    expect(r2.status).toBe(401);
  });

  it('blocks non-agency members (individual / pro) from saving white-label branding (403)', async () => {
    h.currentUser = { id: 'usr_pro', role: 'member', plan: 'pro' };
    const res = await postBranding(
      new NextRequest('https://geoo.si/api/branding', {
        method: 'POST',
        body: JSON.stringify({ agencyName: 'Pro Leak' }),
      })
    );
    expect(res.status).toBe(403);
  });

  it('isolates branding strictly per user_id between Agency Tenant A and Tenant B', async () => {
    const png = await makeRealPng();
    const logoDataUrl = `data:image/png;base64,${png.toString('base64')}`;

    h.currentUser = { id: 'usr_agency_a', role: 'member', plan: 'agency' };
    const saveA = await postBranding(
      new NextRequest('https://geoo.si/api/branding', {
        method: 'POST',
        body: JSON.stringify({
          agencyName: 'Kokos Agency',
          agencyEmail: 'hello@kokos.si',
          agencyLogoUrl: logoDataUrl,
        }),
      })
    );
    expect(saveA.status).toBe(200);

    // Tenant B (even another agency!) must NEVER read Tenant A's branding
    h.currentUser = { id: 'usr_agency_b', role: 'member', plan: 'agency' };
    const getB = await getBranding(new NextRequest('https://geoo.si/api/branding'));
    expect(getB.status).toBe(200);
    const dataB = await getB.json();
    expect(dataB.canEdit).toBe(true);
    expect(dataB.branding.agencyName).toBe('');
    expect(dataB.branding.agencyLogoUrl).toBe('');
    expect(dataB.branding.agencyEmail).toBe('');
  });

  it('rejects malformed or external agencyLogoUrl on POST /api/branding (400)', async () => {
    h.currentUser = { id: 'usr_admin', role: 'admin', plan: 'agency' };
    const res = await postBranding(
      new NextRequest('https://geoo.si/api/branding', {
        method: 'POST',
        body: JSON.stringify({ agencyName: 'Ok', agencyLogoUrl: 'https://evil.test/x.svg' }),
      })
    );
    expect(res.status).toBe(400);
  });
});

describe('/api/audit/profiling Auth & Anti-Cross-Tenant Guard', () => {
  it('rejects unauthenticated requests with 401 before touching DB', async () => {
    const res = await postProfiling(
      new NextRequest('https://geoo.si/api/audit/profiling', {
        method: 'POST',
        body: JSON.stringify({ auditId: 'mon_secret_123' }),
      })
    );
    expect(res.status).toBe(401);
    expect(h.queries).toHaveLength(0);
  });

  it('returns 404 for foreign tenant auditId and never executes unscoped fallback SQL', async () => {
    h.currentUser = { id: 'usr_attacker', role: 'member', plan: 'individual' };
    vi.spyOn(DataStore, 'canUserSpend').mockResolvedValue({
      allowed: true,
      spentUsd: 0,
      limitUsd: 2.5,
      remaining: 2.5,
      bonusUsd: 0,
    });
    vi.spyOn(DataStore, 'getAuditById').mockResolvedValue(null);

    const res = await postProfiling(
      new NextRequest('https://geoo.si/api/audit/profiling', {
        method: 'POST',
        body: JSON.stringify({ auditId: 'mon_victim_123' }),
      })
    );
    expect(res.status).toBe(404);
    expect(h.queries.some((q) => /SELECT data, user_id/.test(q.sql) || /UPDATE monitoring_runs/.test(q.sql))).toBe(false);
  });
});
