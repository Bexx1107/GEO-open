/**
 * Centralized Input Sanitization & Bounds Validation
 * Protects GEO-open APIs against oversized payloads, control character injection,
 * ReDoS vectors, and malformed strings.
 */

const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

/**
 * Sanitizes a general text string:
 * - Ensures string type
 * - Removes harmful non-printable control characters and null bytes
 * - Normalizes and trims whitespace
 * - Enforces a strict maximum length (slices cleanly)
 */
export function sanitizeText(
  value: unknown,
  maxLength: number = 250,
  fallback: string = ''
): string {
  if (typeof value !== 'string') {
    return fallback;
  }
  const cleaned = value.replace(CONTROL_CHARS_RE, '').trim();
  if (cleaned.length === 0) {
    return fallback;
  }
  return cleaned.slice(0, maxLength);
}

/**
 * Sanitizes a domain name:
 * - Strips protocols (http://, https://)
 * - Strips paths, query strings, and trailing slashes
 * - Lowercases and strips invalid host characters
 * - Enforces RFC 1035 compliant max domain length (max 120 chars)
 */
export function sanitizeDomain(value: unknown, maxLength: number = 120): string {
  if (typeof value !== 'string') return '';
  let domain = value.trim().toLowerCase();
  domain = domain.replace(/^https?:\/\//i, '');
  domain = domain.replace(/[\/?:#].*$/, '');
  domain = domain.replace(/[^a-z0-9.-]/g, '');
  domain = domain.replace(/^\.+|\.+$/g, '');
  return domain.slice(0, maxLength);
}

/**
 * Sanitizes and validates a target URL:
 * - Ensures valid http:// or https:// prefix
 * - Strips control characters
 * - Limits max URL length (default 300 chars)
 */
export function sanitizeUrl(value: unknown, maxLength: number = 300): string {
  if (typeof value !== 'string') return '';
  let url = value.replace(CONTROL_CHARS_RE, '').trim();
  if (!url) return '';

  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = `https://${url}`;
  }
  return url.slice(0, maxLength);
}

/**
 * Sanitizes and checks an email address:
 * - Lowercases, trims
 * - Enforces max 120 chars
 * - Validates against standard RFC email pattern
 */
export function sanitizeEmail(value: unknown): string {
  if (typeof value !== 'string') return '';
  const email = value.trim().toLowerCase().slice(0, 120);
  if (!EMAIL_RE.test(email)) return '';
  return email;
}

/**
 * Sanitizes an array of strings (e.g. competitor names, keywords):
 * - Caps total number of items
 * - Sanitizes each item with max string length
 * - Drops empty/blank items
 */
/**
 * Escapes SQL LIKE/ILIKE metacharacters so a user-supplied value is matched literally.
 *
 * `sanitizeText` deliberately does not strip `%` or `_`, so a tenant-controlled company
 * name of `%` turns an `ILIKE` filter into a match-everything wildcard. Pair this with an
 * explicit `ESCAPE '\'` clause in the query.
 */
export function escapeLikePattern(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export function sanitizeStringList(
  items: unknown,
  maxItems: number = 15,
  maxItemLength: number = 80
): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item): item is string => typeof item === 'string')
    .map((s) => sanitizeText(s, maxItemLength))
    .filter(Boolean)
    .slice(0, maxItems);
}
