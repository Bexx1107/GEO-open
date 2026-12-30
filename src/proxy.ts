import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

/**
 * GEO-open request proxy:
 * - Enforces same-origin CSRF checks on state-changing API routes.
 * - Sets a strict self-hosted Content Security Policy (zero third-party analytics).
 * - Optionally gates access with HTTP Basic Auth when APP_PASSWORD is set.
 *   When APP_PASSWORD is unset (default localhost usage), opens straight to the dashboard.
 */

const CRON_PREFIXES = ['/api/cron/'];

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

function checkBasicAuth(req: NextRequest, expected: string): boolean {
  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.startsWith('Basic ')) return false;
  try {
    const decoded = Buffer.from(authHeader.slice(6), 'base64').toString('utf8');
    const sep = decoded.indexOf(':');
    const password = sep >= 0 ? decoded.slice(sep + 1) : decoded;
    return safeEqual(password, expected);
  } catch {
    return false;
  }
}

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Static assets pass through immediately
  if (pathname.includes('.') && !pathname.endsWith('.html')) {
    return NextResponse.next();
  }

  // Optional single-user password gate (recommended when self-hosting behind a proxy)
  const appPassword = process.env.APP_PASSWORD;
  if (
    appPassword &&
    pathname !== '/api/health' &&
    !CRON_PREFIXES.some((p) => pathname.startsWith(p))
  ) {
    if (!checkBasicAuth(req, appPassword)) {
      return new NextResponse('Authentication required', {
        status: 401,
        headers: { 'WWW-Authenticate': 'Basic realm="GEO-open"' },
      });
    }
  }

  // CSRF defence in depth: state-changing API calls must come from our own origin
  if (
    pathname.startsWith('/api/') &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) &&
    !CRON_PREFIXES.some((p) => pathname.startsWith(p))
  ) {
    const origin = req.headers.get('origin');
    if (origin) {
      const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || '';
      let originHost = '';
      try {
        originHost = new URL(origin).host;
      } catch {
        /* invalid origin header */
      }
      if (!originHost || originHost !== host) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
    }
  }

  // Strict self-hosted CSP (zero third-party trackers or ad scripts)
  const cspHeader = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https:",
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; ');

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set('Content-Security-Policy', cspHeader);

  const res = NextResponse.next({ request: { headers: requestHeaders } });
  res.headers.set('Content-Security-Policy', cspHeader);
  res.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  res.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  if (pathname.startsWith('/api/') || pathname.startsWith('/dashboard')) {
    res.headers.set('Cache-Control', 'private, no-cache, no-store, max-age=0, must-revalidate');
    res.headers.set('Pragma', 'no-cache');
  }
  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
