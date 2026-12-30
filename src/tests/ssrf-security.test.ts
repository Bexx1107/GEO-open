import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import sharp from 'sharp';

const h = vi.hoisted(() => ({
  currentUser: null as any,
  dnsOverrides: new Map<string, string>(),
}));

vi.mock('dns/promises', () => ({
  default: {
    lookup: vi.fn(async (host: string) => {
      const override = h.dnsOverrides.get(host.toLowerCase());
      if (override) return [{ address: override, family: 4 }];
      if (host === 'nonexistent-domain-never-exists.si') {
        const err: any = new Error('ENOTFOUND');
        err.code = 'ENOTFOUND';
        throw err;
      }
      return [{ address: '93.184.216.34', family: 4 }];
    }),
  },
}));

vi.mock('@/lib/auth', () => ({
  getSessionUser: vi.fn(async () => h.currentUser),
  isDedicatedAdminInstance: vi.fn().mockReturnValue(false),
}));

import { isSafeUrl, safeFetch } from '../lib/engine/crawler';
import { sanitizeFaviconResponse } from '../lib/security/logo-sanitizer';
import { GET as getFavicon } from '../app/api/favicon/route';
import { POST as postCompetitorSuggest } from '../app/api/competitors/suggest/route';
import { DataStore } from '../lib/db/store';

async function makeRealPng(): Promise<Buffer> {
  return sharp({
    create: { width: 16, height: 16, channels: 4, background: { r: 20, g: 120, b: 90, alpha: 1 } },
  })
    .png()
    .toBuffer();
}

function makeMinimalIco(): Buffer {
  // Valid 22-byte Windows ICO header (reserved=0, type=1, count=1, 16-byte entry)
  const buf = Buffer.alloc(22, 0);
  buf.writeUInt16LE(0, 0);
  buf.writeUInt16LE(1, 2);
  buf.writeUInt16LE(1, 4);
  buf[6] = 16;
  buf[7] = 16;
  return buf;
}

beforeEach(() => {
  h.currentUser = { id: 'usr_test_1', role: 'user', plan: 'pro' };
  h.dnsOverrides.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('SSRF Safety Guard', () => {
  it('blocks localhost and loopback addresses', () => {
    expect(isSafeUrl('http://localhost:3000').safe).toBe(false);
    expect(isSafeUrl('http://127.0.0.1:8080').safe).toBe(false);
    expect(isSafeUrl('http://0.0.0.0').safe).toBe(false);
    expect(isSafeUrl('http://app.localhost').safe).toBe(false);
    expect(isSafeUrl('http://service.local').safe).toBe(false);
    expect(isSafeUrl('http://host.docker.internal:11434').safe).toBe(false);
  });

  it('blocks cloud metadata endpoint (169.254.169.254)', () => {
    expect(isSafeUrl('http://169.254.169.254/latest/meta-data/').safe).toBe(false);
    expect(isSafeUrl('http://169.254.1.1').safe).toBe(false);
  });

  it('blocks private IPv4 networks (10.x, 172.16-31.x, 192.168.x)', () => {
    expect(isSafeUrl('http://10.0.0.5/admin').safe).toBe(false);
    expect(isSafeUrl('http://172.20.0.1').safe).toBe(false);
    expect(isSafeUrl('http://192.168.1.1').safe).toBe(false);
  });

  it('blocks non-HTTP protocols', () => {
    expect(isSafeUrl('file:///etc/passwd').safe).toBe(false);
    expect(isSafeUrl('ftp://ftp.server.com').safe).toBe(false);
    expect(isSafeUrl('gopher://internal.server').safe).toBe(false);
  });

  it('blocks IPv6 loopback, link-local and unique-local addresses', () => {
    expect(isSafeUrl('http://[::1]/status').safe).toBe(false);
    expect(isSafeUrl('http://[fe80::1]/admin').safe).toBe(false);
    expect(isSafeUrl('http://[fc00::1]/internal').safe).toBe(false);
    expect(isSafeUrl('http://[::ffff:127.0.0.1]').safe).toBe(false);
  });

  it('blocks integer and hexadecimal IP representations', () => {
    expect(isSafeUrl('http://2130706433').safe).toBe(false); // 127.0.0.1
    expect(isSafeUrl('http://0x7f000001').safe).toBe(false); // 127.0.0.1
  });

  it('blocks internal and non-routable TLDs', () => {
    expect(isSafeUrl('http://database.internal').safe).toBe(false);
    expect(isSafeUrl('http://myserver.lan').safe).toBe(false);
    expect(isSafeUrl('http://corp.company.test').safe).toBe(false);
  });

  it('allows valid public websites', () => {
    expect(isSafeUrl('https://geoo.si').safe).toBe(true);
    expect(isSafeUrl('https://www.harveynorman.si').safe).toBe(true);
    expect(isSafeUrl('http://example.com/subpath').safe).toBe(true);
  });
});

describe('safeFetch Redirect & Favicon SVG/SSRF Hardening', () => {
  it('blocks 302 redirects from public hosts to loopback, metadata, or CGNAT IPs', async () => {
    for (const badTarget of [
      'http://127.0.0.1:3012/admin',
      'http://169.254.169.254/latest/meta-data/',
      'http://100.87.115.66:3010/',
    ]) {
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
        new Response(null, { status: 302, headers: { location: badTarget } })
      );

      await expect(safeFetch('https://evil-redirect-test.com/start')).rejects.toThrow(/SSRF/i);
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(fetchSpy.mock.calls[0]?.[1]).toMatchObject({ redirect: 'manual' });
      fetchSpy.mockRestore();
    }
  });

  it('rejects SVG and active HTML/script payloads disguised as favicon images', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><circle r="5"/></svg>');
    expect(sanitizeFaviconResponse(svg, 'image/svg+xml')).toBeNull();
    expect(sanitizeFaviconResponse(svg, 'image/png')).toBeNull();

    const bomSvg = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), svg]);
    expect(sanitizeFaviconResponse(bomSvg, 'image/x-icon')).toBeNull();

    const html = Buffer.from('<!doctype html><html><script>alert(1)</script></html>');
    expect(sanitizeFaviconResponse(html, 'image/png')).toBeNull();

    const png = await makeRealPng();
    expect(sanitizeFaviconResponse(png, 'image/png; charset=utf-8')).toEqual({
      buf: png,
      contentType: 'image/png',
    });

    const ico = makeMinimalIco();
    expect(sanitizeFaviconResponse(ico, 'image/x-icon')).toEqual({
      buf: ico,
      contentType: 'image/x-icon',
    });
  });

  it('/api/favicon blocks redirect SSRF and SVG XSS while serving valid PNG with nosniff + sandbox CSP', async () => {
    const redirSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: any) => {
      const u = String(input);
      if (u.startsWith('https://www.google.com/s2/favicons')) {
        return new Response(null, { status: 404 });
      }
      if (u === 'https://redir-ssrf-test.com/favicon.ico') {
        return new Response(null, {
          status: 302,
          headers: { location: 'http://127.0.0.1:3012/api/admin/stats' },
        });
      }
      throw new Error(`Unexpected outbound fetch to ${u}`);
    });

    const ssrfRes = await getFavicon(new NextRequest('http://localhost:3000/api/favicon?domain=redir-ssrf-test.com'));
    expect(ssrfRes.status).toBe(404);
    expect(redirSpy).toHaveBeenCalledTimes(2);
    redirSpy.mockRestore();

    // Reject SVG XSS payload even if Content-Type lies as image/png
    const svgSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: any) => {
      const u = String(input);
      if (u.startsWith('https://www.google.com/s2/favicons')) {
        return new Response('<svg onload="alert(document.domain)"></svg>', {
          status: 200,
          headers: { 'content-type': 'image/png' },
        });
      }
      return new Response('<svg onload="alert(1)"></svg>', {
        status: 200,
        headers: { 'content-type': 'image/svg+xml' },
      });
    });

    const svgRes = await getFavicon(new NextRequest('http://localhost:3000/api/favicon?domain=svg-xss-test.com'));
    expect(svgRes.status).toBe(404);
    svgSpy.mockRestore();

    // Serve valid PNG with hardening headers
    const png = await makeRealPng();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(new Uint8Array(png), { status: 200, headers: { 'content-type': 'image/png' } })
    );
    const okRes = await getFavicon(new NextRequest('http://localhost:3000/api/favicon?domain=valid-png-test.com'));
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('content-type')).toBe('image/png');
    expect(okRes.headers.get('x-content-type-options')).toBe('nosniff');
    expect(okRes.headers.get('content-security-policy')).toContain('sandbox');
  });

  it('/api/competitors/suggest blocks direct, double-scheme, and redirect SSRF attempts', async () => {
    vi.spyOn(DataStore, 'canUserSpend').mockResolvedValue({ allowed: true, remaining: 100 } as any);
    vi.spyOn(DataStore, 'getSettings').mockResolvedValue({ geminiApiKey: '', openaiApiKey: '', anthropicApiKey: '' } as any);

    const noFetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (u: any) => {
      throw new Error(`Unexpected fetch to ${String(u)}`);
    });

    for (const payloadDomain of [
      'http://http://127.0.0.1:3012/admin',
      '127.0.0.1:3012',
      'http://169.254.169.254/latest/meta-data/',
      'localhost:3000',
      'http://10.0.0.5',
    ]) {
      const req = new NextRequest('http://localhost:3000/api/competitors/suggest', {
        method: 'POST',
        body: JSON.stringify({ domain: payloadDomain, brandName: 'Test' }),
      });
      const res = await postCompetitorSuggest(req);
      expect(res.status).toBe(400);
      expect(noFetchSpy).not.toHaveBeenCalled();
    }
    noFetchSpy.mockRestore();

    // Verify 302 redirect to metadata IP during public crawl is blocked cleanly without calling internal IP
    const redirFetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/latest/meta-data/' } })
    );
    const req = new NextRequest('http://localhost:3000/api/competitors/suggest', {
      method: 'POST',
      body: JSON.stringify({ domain: 'public-redir-test.com', brandName: 'Public' }),
    });
    const res = await postCompetitorSuggest(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.crawled).toBe(false);
    expect(redirFetchSpy).toHaveBeenCalledTimes(1);
  });
});
