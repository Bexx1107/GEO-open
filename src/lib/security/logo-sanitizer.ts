import dns from 'dns';
import net from 'net';
import sharp from 'sharp';
import { sanitizeDomain } from './sanitizer';
import { isSafeIp } from '../engine/crawler';

export const MAX_LOGO_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB raw input cap
export const MAX_LOGO_DATA_URL_BYTES = 200 * 1024; // 200 KB sanitized PNG output cap
const MAX_FAVICON_FETCH_BYTES = 512 * 1024;

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff]);
const WEBP_RIFF = Buffer.from('RIFF', 'ascii');
const WEBP_TAG = Buffer.from('WEBP', 'ascii');
const GIF87_MAGIC = Buffer.from('GIF87a', 'ascii');
const GIF89_MAGIC = Buffer.from('GIF89a', 'ascii');

/** Only admins and Agencija subscribers may configure white-label report branding. */
export function canUseWhiteLabel(user?: { role?: string; plan?: string } | null): boolean {
  return Boolean(user && (user.role === 'admin' || user.plan === 'agency'));
}

const SAFE_FAVICON_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/x-icon',
  'image/vnd.microsoft.icon',
]);

export function hasAllowedRasterMagic(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  if (buf.subarray(0, 8).equals(PNG_MAGIC)) return true;
  if (buf.subarray(0, 3).equals(JPEG_MAGIC)) return true;
  if (buf.subarray(0, 4).equals(WEBP_RIFF) && buf.subarray(8, 12).equals(WEBP_TAG)) return true;
  if (buf.subarray(0, 6).equals(GIF87_MAGIC) || buf.subarray(0, 6).equals(GIF89_MAGIC)) return true;
  return false;
}

export function hasAllowedIcoMagic(buf: Buffer): boolean {
  return (
    buf.length >= 22 &&
    buf[0] === 0x00 &&
    buf[1] === 0x00 &&
    buf[2] === 0x01 &&
    buf[3] === 0x00 &&
    buf.readUInt16LE(4) >= 1
  );
}

export function looksLikeTextOrActiveCode(buf: Buffer): boolean {
  const head = buf.subarray(0, 512).toString('utf8').replace(/^\uFEFF/, '').toLowerCase().trimStart();
  return (
    head.startsWith('<svg') ||
    head.startsWith('<?xml') ||
    head.startsWith('<!doctype') ||
    head.startsWith('<html') ||
    head.startsWith('<script') ||
    head.startsWith('<?php') ||
    head.startsWith('<!--')
  );
}

/**
 * Validates fetched favicon bytes & MIME type, rejecting SVGs, active markup,
 * spoofed content-types, and non-image binaries.
 */
export function sanitizeFaviconResponse(
  buf: Buffer,
  rawContentType: string
): { buf: Buffer; contentType: string } | null {
  if (!Buffer.isBuffer(buf) || buf.length < 22 || buf.length > MAX_FAVICON_FETCH_BYTES) {
    return null;
  }
  const normalizedType = rawContentType.split(';')[0].trim().toLowerCase();
  const contentType = normalizedType === 'image/jpg' ? 'image/jpeg' : normalizedType;
  if (!SAFE_FAVICON_MIME_TYPES.has(contentType)) {
    return null;
  }
  if (looksLikeTextOrActiveCode(buf)) {
    return null;
  }

  if (contentType === 'image/x-icon' || contentType === 'image/vnd.microsoft.icon') {
    if (!hasAllowedIcoMagic(buf) && !hasAllowedRasterMagic(buf)) {
      return null;
    }
    return { buf, contentType };
  }

  if (contentType === 'image/png' && !buf.subarray(0, 8).equals(PNG_MAGIC)) return null;
  if (contentType === 'image/jpeg' && !buf.subarray(0, 3).equals(JPEG_MAGIC)) return null;
  if (contentType === 'image/webp' && !(buf.subarray(0, 4).equals(WEBP_RIFF) && buf.subarray(8, 12).equals(WEBP_TAG))) return null;
  if (contentType === 'image/gif' && !(buf.subarray(0, 6).equals(GIF87_MAGIC) || buf.subarray(0, 6).equals(GIF89_MAGIC))) return null;

  return { buf, contentType };
}

/**
 * Strictly validates magic bytes and re-encodes an uploaded or fetched raster image
 * from decoded pixel data into a normalized, metadata-stripped PNG data URL.
 * Rejects SVGs, HTML/PHP payloads, executables, and oversized inputs.
 */
export async function sanitizeRasterImageToPngDataUrl(
  buf: Buffer,
  _opts?: { allowIco?: boolean }
): Promise<{ dataUrl: string; width: number; height: number; bytes: number }> {
  if (!Buffer.isBuffer(buf) || buf.length < 32) {
    throw new Error('Datoteka je prazna ali poškodovana.');
  }
  if (buf.length > MAX_LOGO_UPLOAD_BYTES) {
    throw new Error('Slika presega največjo dovoljeno velikost (2 MB).');
  }
  if (looksLikeTextOrActiveCode(buf) || !hasAllowedRasterMagic(buf)) {
    throw new Error('Dovoljene so samo veljavne rasterske slike (PNG, JPG, WebP ali GIF). SVG in aktivna koda nista dovoljena.');
  }

  let out: { data: Buffer; info: { width?: number; height?: number } };
  try {
    out = await sharp(buf, { limitInputPixels: 16_777_216, animated: false })
      .rotate()
      .resize(320, 128, { fit: 'inside', withoutEnlargement: true })
      .png({ compressionLevel: 9, palette: true })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new Error('Datoteke ni bilo mogoče varno dekodirati kot veljavno sliko.');
  }

  const output = out.data;
  const width = out.info.width || 0;
  const height = out.info.height || 0;

  if (
    output.length < 32 ||
    output.length > MAX_LOGO_DATA_URL_BYTES ||
    !output.subarray(0, 8).equals(PNG_MAGIC) ||
    width <= 0 ||
    height <= 0
  ) {
    throw new Error('Prekodiran logotip presega dovoljeno velikost (200 KB) ali nima veljavnih dimenzij.');
  }

  return {
    dataUrl: `data:image/png;base64,${output.toString('base64')}`,
    width,
    height,
    bytes: output.length,
  };
}

/** Validates an already-encoded agencyLogoUrl field before writing to DB. */
export function isValidStoredLogoDataUrl(val: unknown): boolean {
  if (val === '') return true;
  if (typeof val !== 'string') return false;
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(val)) return false;

  const b64 = val.slice('data:image/png;base64,'.length);
  const decoded = Buffer.from(b64, 'base64');
  if (decoded.length < 32 || decoded.length > MAX_LOGO_DATA_URL_BYTES) return false;
  return decoded.subarray(0, 8).equals(PNG_MAGIC);
}

async function isPublicHostname(host: string): Promise<boolean> {
  if (!host || !host.includes('.') || net.isIP(host) !== 0) {
    return false;
  }
  const lower = host.toLowerCase();
  if (lower === 'localhost' || lower.endsWith('.local') || lower.endsWith('.internal')) {
    return false;
  }
  try {
    const records = await dns.promises.lookup(host, { all: true });
    if (!records || records.length === 0) return false;
    return records.every((r) => isSafeIp(r.address));
  } catch {
    return false;
  }
}

async function fetchPublicImageBuffer(startUrl: string): Promise<Buffer | null> {
  let currentUrl = startUrl;
  for (let hop = 0; hop <= 3; hop += 1) {
    let parsed: URL;
    try {
      parsed = new URL(currentUrl);
    } catch {
      return null;
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (!(await isPublicHostname(parsed.hostname))) {
      return null;
    }

    try {
      const res = await fetch(parsed.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(4000),
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; GeooReportBot/1.0)',
          Accept: 'image/png,image/jpeg,image/webp,image/gif;q=0.9,*/*;q=0.1',
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location');
        if (!loc || hop >= 3) return null;
        currentUrl = new URL(loc, parsed).toString();
        continue;
      }

      if (!res.ok) return null;
      const ct = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!ct.startsWith('image/') || ct === 'image/svg+xml') {
        return null;
      }

      const arr = await res.arrayBuffer();
      if (arr.byteLength < 32 || arr.byteLength > MAX_FAVICON_FETCH_BYTES) {
        return null;
      }
      return Buffer.from(arr);
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Fetches a domain's favicon/apple-touch-icon safely (SSRF & redirect guarded)
 * and re-encodes it through Sharp into a clean canonical PNG data URL.
 */
export async function fetchAndSanitizeWebsiteLogo(
  rawWebsite: string
): Promise<{ dataUrl: string; width: number; height: number; bytes: number; sourceDomain: string }> {
  const domain = sanitizeDomain(rawWebsite, 120);
  if (!domain || !(await isPublicHostname(domain))) {
    throw new Error('Vnesite veljavno javno spletno stran agencije (npr. https://agencija.si).');
  }

  const candidates = [
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`,
    `https://${domain}/apple-touch-icon.png`,
    `https://${domain}/favicon.png`,
  ];

  for (const url of candidates) {
    const rawBuf = await fetchPublicImageBuffer(url);
    if (!rawBuf) continue;
    try {
      const clean = await sanitizeRasterImageToPngDataUrl(rawBuf);
      return { ...clean, sourceDomain: domain };
    } catch {
      // Try next candidate
    }
  }

  throw new Error('Ni bilo mogoče samodejno pridobiti logotipa s te domene — naložite PNG, JPG ali WebP datoteko.');
}
