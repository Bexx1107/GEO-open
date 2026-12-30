import net from "net";
import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { sanitizeDomain } from "@/lib/security/sanitizer";
import { isSafeUrlWithDns, safeFetch } from "@/lib/engine/crawler";
import { sanitizeFaviconResponse } from "@/lib/security/logo-sanitizer";

export const dynamic = "force-dynamic";

interface CachedIcon {
  buf: Buffer;
  contentType: string;
  expiresAt: number;
}

const faviconCache = new Map<string, CachedIcon>();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;
const MAX_ICON_BYTES = 256 * 1024;

function faviconHeaders(contentType: string): Record<string, string> {
  return {
    "Content-Type": contentType,
    "Cache-Control": "private, max-age=86400",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
  };
}

async function fetchImageBytes(url: string): Promise<{ buf: Buffer; contentType: string } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await safeFetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; GeooReportBot/1.0)",
        Accept: "image/png,image/jpeg,image/webp,image/gif,image/x-icon,image/vnd.microsoft.icon;q=0.9,*/*;q=0.1",
      },
    });
    if (!res.ok) {
      try { await res.body?.cancel(); } catch {}
      return null;
    }

    const declaredLength = Number(res.headers.get("content-length") || "0");
    if (declaredLength > MAX_ICON_BYTES) {
      try { await res.body?.cancel(); } catch {}
      return null;
    }

    const rawContentType = res.headers.get("content-type") || "";
    const arr = await res.arrayBuffer();
    if (arr.byteLength < 22 || arr.byteLength > MAX_ICON_BYTES) return null;

    return sanitizeFaviconResponse(Buffer.from(arr), rawContentType);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rawDomain = req.nextUrl.searchParams.get("domain") || "";
  const domain = sanitizeDomain(rawDomain, 120);
  if (!domain || !domain.includes(".") || net.isIP(domain) !== 0) {
    return NextResponse.json({ error: "Invalid domain" }, { status: 400 });
  }

  const hostCheck = await isSafeUrlWithDns(`https://${domain}/favicon.ico`);
  if (!hostCheck.safe) {
    return NextResponse.json({ error: "Invalid domain" }, { status: 400 });
  }

  const cached = faviconCache.get(domain);
  if (cached && cached.expiresAt > Date.now()) {
    return new NextResponse(new Uint8Array(cached.buf), {
      status: 200,
      headers: faviconHeaders(cached.contentType),
    });
  }

  let fetched = await fetchImageBytes(
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`
  );
  if (!fetched) {
    fetched = await fetchImageBytes(`https://${domain}/favicon.ico`);
  }

  if (!fetched) {
    return new NextResponse(null, { status: 404 });
  }

  if (faviconCache.size >= MAX_CACHE_ENTRIES) {
    faviconCache.clear();
  }
  faviconCache.set(domain, {
    buf: fetched.buf,
    contentType: fetched.contentType,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });

  return new NextResponse(new Uint8Array(fetched.buf), {
    status: 200,
    headers: faviconHeaders(fetched.contentType),
  });
}
