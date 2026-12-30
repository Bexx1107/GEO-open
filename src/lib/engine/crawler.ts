import * as cheerio from 'cheerio';
import dns from 'dns/promises';
import { CrawlResult } from '../types';
import { getLocale } from '../locales';
import { getKnownBrandCategories } from './brand-inference';

const CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const THIN_CONTENT_THRESHOLD = 250;

/**
 * SSRF Safety Validator: Rejects localhost, cloud metadata, and private network addresses.
 */
export function isSafeUrl(rawUrl: string): { safe: boolean; reason?: string } {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { safe: false, reason: `Nepodprt protokol "${parsed.protocol}". Dovoljena sta samo HTTP in HTTPS.` };
    }

    const hostname = parsed.hostname.toLowerCase();
    const cleanHost = hostname.replace(/^\[|\]$/g, '');

    // Block localhost, docker, and internal TLDs
    if (
      cleanHost === 'localhost' ||
      cleanHost === '127.0.0.1' ||
      cleanHost === '0.0.0.0' ||
      cleanHost === '::1' ||
      cleanHost === '0:0:0:0:0:0:0:1' ||
      cleanHost.endsWith('.localhost') ||
      cleanHost.endsWith('.local') ||
      cleanHost.endsWith('.internal') ||
      cleanHost.endsWith('.lan') ||
      cleanHost.endsWith('.home') ||
      cleanHost.endsWith('.corp') ||
      cleanHost.endsWith('.test') ||
      cleanHost.endsWith('.example') ||
      cleanHost.endsWith('.invalid') ||
      cleanHost === 'host.docker.internal'
    ) {
      return { safe: false, reason: 'Dostop do lokalnih ali internih naslovov je varnostno onemogočen (SSRF zaščita).' };
    }

    // Block integer / hex IP bypasses (e.g., http://2130706433 or 0x7f000001)
    if (/^\d+$/.test(cleanHost) || /^0x[0-9a-f]+$/i.test(cleanHost)) {
      return { safe: false, reason: 'Številčni ali heksadecimalni IP naslovi niso dovoljeni (SSRF zaščita).' };
    }

    // Block IPv6 link-local, unique-local, and IPv4-mapped IPv6
    if (
      cleanHost.startsWith('fe80:') ||
      cleanHost.startsWith('fc00:') ||
      cleanHost.startsWith('fd00:') ||
      cleanHost.startsWith('::ffff:')
    ) {
      return { safe: false, reason: 'Dostop do zasebnih IPv6 območij je prepovedan (SSRF zaščita).' };
    }

    // Block private IPv4 ranges (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 127.0.0.0/8, 169.254.0.0/16, 0.0.0.0/8)
    const ipv4Match = cleanHost.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4Match) {
      const o1 = parseInt(ipv4Match[1], 10);
      const o2 = parseInt(ipv4Match[2], 10);
      if (
        o1 === 10 ||
        o1 === 127 ||
        o1 === 0 ||
        (o1 === 172 && o2 >= 16 && o2 <= 31) ||
        (o1 === 192 && o2 === 168) ||
        (o1 === 169 && o2 === 254)
      ) {
        return { safe: false, reason: 'Dostop do zasebnih IP območij je prepovedan (SSRF zaščita).' };
      }
    }

    return { safe: true };
  } catch {
    return { safe: false, reason: 'Neveljaven spletni naslov.' };
  }
}

/**
 * Checks whether an IP string is safe (not localhost, private, CGNAT, or cloud metadata).
 */
export function isSafeIp(ip: string): boolean {
  if (!ip || typeof ip !== 'string') return false;
  let clean = ip.trim().toLowerCase().replace(/^\[|\]$/g, '');

  if (clean.startsWith('::ffff:')) {
    clean = clean.slice(7);
  }

  if (clean.includes(':')) {
    if (clean === '::1' || clean === '::' || clean === '0:0:0:0:0:0:0:1') return false;
    if (clean.startsWith('fe80:') || clean.startsWith('fc') || clean.startsWith('fd')) return false;
    return true;
  }

  const parts = clean.split('.');
  if (parts.length !== 4) return false;
  const nums = parts.map((p) => parseInt(p, 10));
  if (nums.some((n) => isNaN(n) || n < 0 || n > 255)) return false;

  const [o1, o2] = nums;
  if (o1 === 0 || o1 === 127 || o1 === 10) return false;
  if (o1 === 172 && o2 >= 16 && o2 <= 31) return false;
  if (o1 === 192 && o2 === 168) return false;
  if (o1 === 169 && o2 === 254) return false;
  if (o1 === 100 && o2 >= 64 && o2 <= 127) return false;
  if (nums[0] === 255 && nums[1] === 255 && nums[2] === 255 && nums[3] === 255) return false;

  return true;
}

/**
 * Validates URL string and resolves its DNS records to ensure they do not point to internal/private IPs.
 */
export interface SafeUrlResult {
  safe: boolean;
  reason?: string;
  code?: 'SSRF_BLOCKED' | 'DNS_NOT_FOUND' | 'INVALID_URL';
}

export async function isSafeUrlWithDns(rawUrl: string): Promise<SafeUrlResult> {
  const basic = isSafeUrl(rawUrl);
  if (!basic.safe) {
    return {
      safe: false,
      reason: basic.reason,
      code: 'SSRF_BLOCKED',
    };
  }

  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.replace(/^\[|\]$/g, '');

    if (/^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host.includes(':')) {
      if (!isSafeIp(host)) {
        return {
          safe: false,
          reason: 'Dostop do tega IP naslova je prepovedan (SSRF zaščita).',
          code: 'SSRF_BLOCKED',
        };
      }
      return { safe: true };
    }

    let records;
    try {
      records = await dns.lookup(host, { all: true });
    } catch (dnsErr: any) {
      const isNotFound =
        dnsErr?.code === 'ENOTFOUND' ||
        dnsErr?.code === 'EAI_NODATA' ||
        dnsErr?.code === 'ENODATA' ||
        dnsErr?.code === 'EAI_NONAME' ||
        String(dnsErr?.message).includes('ENOTFOUND');

      if (isNotFound) {
        return {
          safe: false,
          reason: `Domena "${host}" ne obstaja ali je ni bilo mogoče najti v DNS.`,
          code: 'DNS_NOT_FOUND',
        };
      }

      return {
        safe: false,
        reason: `Napaka pri preverjanju domene "${host}": strežnik ni dosegljiv.`,
        code: 'DNS_NOT_FOUND',
      };
    }

    if (!records || records.length === 0) {
      return {
        safe: false,
        reason: `Domena "${host}" ne obstaja ali je ni bilo mogoče najti v DNS.`,
        code: 'DNS_NOT_FOUND',
      };
    }

    for (const rec of records) {
      if (!isSafeIp(rec.address)) {
        return {
          safe: false,
          reason: `Varnostna blokada (SSRF): domena "${host}" se razreši v notranji IP (${rec.address}).`,
          code: 'SSRF_BLOCKED',
        };
      }
    }

    return { safe: true };
  } catch (err: any) {
    return {
      safe: false,
      reason: 'Neveljaven spletni naslov.',
      code: 'INVALID_URL',
    };
  }
}

/**
 * SSRF-Safe Fetch: validates destination IP before each request and re-validates on any HTTP 3xx redirect.
 */
export async function safeFetch(rawUrl: string, init?: RequestInit, maxRedirects = 3): Promise<Response> {
  let currentUrl = rawUrl;
  let remaining = maxRedirects;

  while (true) {
    const safety = await isSafeUrlWithDns(currentUrl);
    if (!safety.safe) {
      throw new Error(`SSRF varnostna blokada: ${safety.reason}`);
    }

    const res = await fetch(currentUrl, {
      ...init,
      redirect: 'manual',
    });

    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const loc = res.headers.get('location');
      if (!loc) return res;

      try { await res.body?.cancel(); } catch {}
      if (remaining <= 0) {
        throw new Error('Preveč preusmeritev (SSRF zaščita).');
      }
      remaining--;
      currentUrl = new URL(loc, currentUrl).toString();
      continue;
    }

    return res;
  }
}


export interface AICrawlerDef {
  botName: string;
  userAgent: string;
  category: 'openai' | 'anthropic' | 'google' | 'perplexity' | 'meta' | 'apple' | 'other_ai';
  robotsToken: string;
}

export const AI_CRAWLERS: AICrawlerDef[] = [
  // OpenAI
  { botName: 'GPTBot', userAgent: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)', category: 'openai', robotsToken: 'gptbot' },
  { botName: 'OAI-SearchBot', userAgent: 'Mozilla/5.0 (compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot)', category: 'openai', robotsToken: 'oai-searchbot' },
  { botName: 'ChatGPT-User', userAgent: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ChatGPT-User/1.0; +https://openai.com/bot)', category: 'openai', robotsToken: 'chatgpt-user' },
  // Google
  { botName: 'Google-Extended', userAgent: 'Mozilla/5.0 (compatible; Google-Extended)', category: 'google', robotsToken: 'google-extended' },
  { botName: 'GoogleOther', userAgent: 'Mozilla/5.0 (compatible; GoogleOther)', category: 'google', robotsToken: 'googleother' },
  // Anthropic
  { botName: 'ClaudeBot', userAgent: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +https://www.anthropic.com/claudebot)', category: 'anthropic', robotsToken: 'claudebot' },
  { botName: 'Claude-User', userAgent: 'Mozilla/5.0 (compatible; Claude-User/1.0; +https://www.anthropic.com)', category: 'anthropic', robotsToken: 'claude-user' },
  { botName: 'Claude-SearchBot', userAgent: 'Mozilla/5.0 (compatible; Claude-SearchBot/1.0; +https://www.anthropic.com)', category: 'anthropic', robotsToken: 'claude-searchbot' },
  { botName: 'anthropic-ai', userAgent: 'anthropic-ai', category: 'anthropic', robotsToken: 'anthropic-ai' },
  // Perplexity
  { botName: 'PerplexityBot', userAgent: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)', category: 'perplexity', robotsToken: 'perplexitybot' },
  { botName: 'Perplexity-User', userAgent: 'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)', category: 'perplexity', robotsToken: 'perplexity-user' },
  // Amazon
  { botName: 'Amazonbot', userAgent: 'Mozilla/5.0 (compatible; Amazonbot/0.1; +https://developer.amazon.com/support/amazonbot)', category: 'other_ai', robotsToken: 'amazonbot' },
  // Meta
  { botName: 'Meta-ExternalAgent', userAgent: 'Mozilla/5.0 (compatible; Meta-ExternalAgent/1.0; +https://developers.facebook.com/docs/sharing/webmasters/crawler)', category: 'meta', robotsToken: 'meta-externalagent' },
  { botName: 'Meta-ExternalFetcher', userAgent: 'Mozilla/5.0 (compatible; Meta-ExternalFetcher/1.0; +https://developers.facebook.com/docs/sharing/webmasters/crawler)', category: 'meta', robotsToken: 'meta-externalfetcher' },
  { botName: 'FacebookBot', userAgent: 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)', category: 'meta', robotsToken: 'facebookbot' },
  // Apple
  { botName: 'Applebot-Extended', userAgent: 'Mozilla/5.0 (compatible; Applebot-Extended/0.1; +http://www.apple.com/go/applebot)', category: 'apple', robotsToken: 'applebot-extended' },
  // Other Leading AI & Search Crawlers
  { botName: 'GrokBot', userAgent: 'GrokBot/1.0', category: 'other_ai', robotsToken: 'grokbot' },
  { botName: 'Bytespider', userAgent: 'Mozilla/5.0 (compatible; Bytespider; spider-feedback@bytedance.com)', category: 'other_ai', robotsToken: 'bytespider' },
  { botName: 'cohere-ai', userAgent: 'cohere-ai', category: 'other_ai', robotsToken: 'cohere-ai' },
  { botName: 'CCBot', userAgent: 'CCBot/2.0 (https://commoncrawl.org/faq/)', category: 'other_ai', robotsToken: 'ccbot' },
  { botName: 'Diffbot', userAgent: 'Diffbot/0.1; (+http://www.diffbot.com)', category: 'other_ai', robotsToken: 'diffbot' },
  { botName: 'ImagesiftBot', userAgent: 'ImagesiftBot; (+https://imagesift.com)', category: 'other_ai', robotsToken: 'imagesiftbot' },
  { botName: 'Omgilibot', userAgent: 'omgilibot/0.4 +http://omgili.com/Crawler.html', category: 'other_ai', robotsToken: 'omgilibot' },
];

export class SiteCrawler {
  private targetUrl: string;
  private cleanDomain: string;
  private localeCode: string;

  constructor(targetUrl: string, localeCode: string = 'sl') {
    let url = targetUrl.trim();
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = 'https://' + url;
    }
    this.targetUrl = url;
    this.localeCode = localeCode;
    try {
      const parsed = new URL(url);
      this.cleanDomain = parsed.hostname.toLowerCase().replace(/^www\./, '');
    } catch {
      this.cleanDomain = targetUrl.toLowerCase().replace(/^www\./, '');
    }
  }

  async crawl(
    options: { useMock?: boolean; scrapingApiKey?: string } = {}
  ): Promise<CrawlResult> {
    // 0. SSRF Safety Check: Block localhost, cloud metadata, and internal IP ranges
    if (!options.useMock) {
      const safety = await isSafeUrlWithDns(this.targetUrl);
      if (!safety.safe) {
        throw new Error(safety.reason || 'Dostop do tega spletnega naslova ni dovoljen.');
      }
    }

    // Return baseline mock result if mock mode is explicitly active (for tests/demos)
    if (options.useMock) {
      return this.mockResult('Mock mode enabled');
    }

    const effectiveScrapingKey = options.scrapingApiKey || process.env.FIRECRAWL_API_KEY || '';

    // If Firecrawl key is provided, attempt Firecrawl first
    if (effectiveScrapingKey.trim()) {
      try {
        const fcResult = await this.crawlFirecrawl(effectiveScrapingKey.trim());
        // If Firecrawl returned substantive content, return it directly
        if (fcResult.wordCount >= 40 || fcResult.pageTitle) {
          return fcResult;
        }
        // If Firecrawl returned almost nothing (< 40 words and no title), try native crawl fallback
        console.warn(
          `[SiteCrawler] Firecrawl produced thin content (${fcResult.wordCount} words, title: "${fcResult.pageTitle}"). Attempting native crawl fallback...`
        );
        const nativeResult = await this.crawlNative();
        if (nativeResult.wordCount > fcResult.wordCount) {
          return nativeResult;
        }
        return fcResult;
      } catch (firecrawlErr: any) {
        console.warn(
          `[SiteCrawler] Firecrawl failed (${firecrawlErr?.message || firecrawlErr}), falling back to direct fetch+cheerio crawler`
        );
      }
    }

    // Resilient fallback to direct fetch+cheerio
    return await this.crawlNative();
  }

  private async crawlNative(): Promise<CrawlResult> {
    const startTime = Date.now();
    let res: Response;
    try {
      res = await safeFetch(this.targetUrl, {
        headers: {
          'User-Agent': CHROME_UA,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
          'Accept-Language': 'sl-SI,sl;q=0.9,en-US;q=0.8,en;q=0.7',
          'Cache-Control': 'no-cache',
        },
        signal: AbortSignal.timeout(15000),
      });
    } catch (networkErr: any) {
      console.warn(`[SiteCrawler] Direct crawl request failed for ${this.targetUrl}: ${networkErr?.message || 'timeout'}`);
      throw new Error(`Spletna stran ${this.cleanDomain} je nedosegljiva (${networkErr?.message || 'časovna omejitev povezave'}). Preverite dostopnost domene.`);
    }

    if (!res.ok && (res.status === 403 || res.status === 429 || res.status === 503)) {
      try {
        const retryRes = await safeFetch(this.targetUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          },
          signal: AbortSignal.timeout(15000),
        });
        if (retryRes.ok) {
          const retryHtml = await retryRes.text();
          const finalUrl = retryRes.url || this.targetUrl;
          const elapsed = Date.now() - startTime;
          return await this.analyzeHtml(retryHtml, finalUrl, 'fetch+cheerio', elapsed);
        }
      } catch (retryErr: any) {
        console.warn(`[SiteCrawler] Googlebot retry failed: ${retryErr?.message}`);
      }
    }

    if (!res.ok) {
      console.warn(`[SiteCrawler] Direct crawl HTTP ${res.status}: ${res.statusText} for ${this.targetUrl}`);
      throw new Error(`Spletna stran ${this.cleanDomain} je vrnila status HTTP ${res.status} (${res.statusText || 'dostop zavrnjen'}).`);
    }

    const html = await res.text();
    const finalUrl = res.url || this.targetUrl;
    const elapsed = Date.now() - startTime;
    return await this.analyzeHtml(html, finalUrl, 'fetch+cheerio', elapsed);
  }

  private async crawlFirecrawl(
    apiKey: string,
    waitForMs: number = 3500,
    attempt: number = 1
  ): Promise<CrawlResult> {
    const startTime = Date.now();
    let res: Response;
    try {
      res = await fetch('https://api.firecrawl.dev/v2/scrape', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey.trim()}`,
        },
        body: JSON.stringify({
          url: this.targetUrl,
          formats: ['markdown', 'rawHtml', 'html'],
          maxAge: 0,
          waitFor: waitForMs,
          blockAds: true,
          removeBase64Images: true,
        }),
        signal: AbortSignal.timeout(45000),
      });
    } catch (networkErr: any) {
      const isEn = this.localeCode === 'en';
      throw new Error(
        isEn
          ? `Firecrawl network request failed: ${networkErr?.message || 'timeout'}`
          : `Povezava s Firecrawl API ni uspela: ${networkErr?.message || 'časovna prekinitev'}`
      );
    }

    if (!res.ok) {
      let errDetail = `HTTP ${res.status} ${res.statusText}`;
      try {
        const errJson = await res.json();
        if (errJson?.error) {
          errDetail = typeof errJson.error === 'string' ? errJson.error : JSON.stringify(errJson.error);
        } else if (errJson?.message) {
          errDetail = errJson.message;
        }
      } catch {
        // ignore JSON parse error
      }
      const isEn = this.localeCode === 'en';
      throw new Error(
        isEn
          ? `Firecrawl API error (${errDetail}). Please verify your Firecrawl API key or available credits.`
          : `Napaka Firecrawl API (${errDetail}). Preverite veljavnost Firecrawl API ključa ali stanje kreditov.`
      );
    }

    const data = await res.json();
    const cleanHtml = data?.data?.html || data?.html;
    const rawHtml = data?.data?.rawHtml;
    // Prefer clean rendered HTML (post-JS execution DOM). Fallback to rawHtml only if cleanHtml is absent.
    const html = (cleanHtml && cleanHtml.length > 100) ? cleanHtml : (rawHtml || '');
    const finalUrl = data?.data?.metadata?.sourceURL || data?.data?.metadata?.url || this.targetUrl;

    if (!html || html.length < 50) {
      const isEn = this.localeCode === 'en';
      throw new Error(
        isEn
          ? `Firecrawl returned empty HTML content for ${this.targetUrl}.`
          : `Firecrawl je vrnil prazno vsebino (HTML) za domeno ${this.targetUrl}.`
      );
    }

    // Measure actual direct HTTP TTFB/response instead of attributing Firecrawl cloud browser queue/hydration overhead to the target site
    let measuredFetchMs = 0;
    try {
      const probeStart = Date.now();
      const probeRes = await safeFetch(finalUrl, {
        method: 'GET',
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GeooAudit/1.0)' },
        signal: AbortSignal.timeout(3500),
      });
      if (probeRes.ok || (probeRes.status >= 300 && probeRes.status < 400)) {
        measuredFetchMs = Math.max(1, Date.now() - probeStart);
      }
      try { await probeRes.body?.cancel(); } catch {}
    } catch {
      measuredFetchMs = 0;
    }
    const result = await this.analyzeHtml(html, finalUrl, 'firecrawl_api', measuredFetchMs, data?.data?.metadata);

    // Thin Content Guard:
    // If the scraped result has fewer than 60 words or missing title with < 120 words,
    // the page may still have been hydrating or caught on an interstitial. Retry once with a longer wait (5000ms).
    if (attempt === 1 && (result.wordCount < 60 || (!result.pageTitle && result.wordCount < 120))) {
      console.warn(
        `[SiteCrawler] Firecrawl result was thin (words=${result.wordCount}, title="${result.pageTitle}"). Retrying with waitFor=5000ms...`
      );
      try {
        const retryResult = await this.crawlFirecrawl(apiKey, 5000, 2);
        if (retryResult.wordCount > result.wordCount || (retryResult.pageTitle && !result.pageTitle)) {
          return retryResult;
        }
      } catch (retryErr: any) {
        console.warn(`[SiteCrawler] Firecrawl thin-content retry failed: ${retryErr?.message || retryErr}`);
      }
    }

    return result;
  }

  private async analyzeHtml(
    html: string,
    finalUrl: string,
    method: 'fetch+cheerio' | 'firecrawl_api',
    fetchTimeMs: number,
    metadata?: any
  ): Promise<CrawlResult> {
    const $ = cheerio.load(html);
    const locale = getLocale(this.localeCode);

    // 1. Extract Navigation / Category Links and Product Groups BEFORE removing nav/header
    const detectedCategories: string[] = [];
    const seenCategories = new Set<string>();

    const UTILITY_WORDS_REGEX =
      /^(blog|novice|clanki|članki|prispevki|fotocenter|foto razvijanje|dariln[aei]|darilni bon|darilne kartice|gift card|voucher|eksponat[i]?|odprodaj[ae]|akcij[ae]|katalog[i]?|letak|prospekt|trgovin[ae]|poslovalnic[ae]|lokacij[ae]|salon[i]?|odpiraln|kontakt[i]?|o nas|kdo smo|podjetje|vodstvo|zgodovin[ae]|karier[ae]|zaposlitev|delovna mesta|novinarsk|mediji|prijava|registrac|odjava|geslo|profil|moj račun|račun|pregled|naročil[ao]?|status naročila|sledi naročilu|moj[ae]?|košaric[ae]|blagajn[ae]|checkout|plačil[ao]|obrok|dostav[ae]|vračil[ao]|reklamacij[ae]|garancij[ae]|servis|pomoč|podpor[ae]|faq|vprašanj[ae]|pogoj[i]?|pravil[ao]?|politika|zasebnost|piškotk[i]?|pravna obvestil[ao]|vse pravice|avtorske pravice|home|domov|kazalo|iskanje|search|menu|meni|filtri|nazaj|več|poglej|preberi|ogled|prenos|prijava na|naroči se)$/i;

    const UTILITY_HREF_REGEX =
      /\/blog|\/foto|\/dariln|\/gift|\/katalog|\/letak|\/account|\/prijava|\/customer|\/cart|\/checkout|\/politika|\/terms|\/privacy|\/kontakt|\/o-nas|\/about|\/trgovine|\/poslovalnice|\/super-jamstvo|\/odprodaja|\/garancij/i;

    const addCategoryCandidate = (raw: string) => {
      const clean = raw.trim().replace(/^[-•#\d.]+\s*/, '').replace(/\s+/g, ' ');
      const lower = clean.toLowerCase();
      if (
        clean.length >= 3 &&
        clean.length <= 40 &&
        !seenCategories.has(lower) &&
        !UTILITY_WORDS_REGEX.test(lower) &&
        !/prijava|registrac|košaric|kontakt|pomoč|domov|o nas|splošni pogoji|politika|zasebnost|login|cart|checkout|piškotk|vse pravice|iskanje|moj račun|darilne kartice|darilni bon|fotocenter|status naročila|sledi naročilu|varstvo osebnih|pravno obvestilo/i.test(lower)
      ) {
        seenCategories.add(lower);
        detectedCategories.push(clean);
      }
    };

    // Page title & description
    const pageTitle =
      $('title').text().trim() ||
      $('meta[property="og:title"]').attr('content')?.trim() ||
      metadata?.title ||
      metadata?.ogTitle ||
      metadata?.['og:title'] ||
      '';
    const metaDescription =
      $('meta[name="description"]').attr('content')?.trim() ||
      $('meta[property="og:description"]').attr('content')?.trim() ||
      metadata?.description ||
      metadata?.ogDescription ||
      metadata?.['og:description'] ||
      '';

    // 1a. Extract core departments from meta description (e.g. "...s kakovostnim pohištvom, elektroniko in gospodinjskimi aparati...")
    if (metaDescription) {
      const descMatches = metaDescription.match(/(?:s|z|ponuja|ponudbo|izborom)\s+(?:kakovostnim|vrhunskim|širokim|široko izbiro|bogato ponudbo)?\s*([^.]+?)(?:\spri|\szagotovljeno|\sodlične|\sveč\sna|\sv\ssloveniji|\.|$)/i);
      if (descMatches && descMatches[1]) {
        const parts = descMatches[1].split(/,|\sin\s|\ster\s/).map((s: string) => s.trim().replace(/^(s|z|in|ter)\s+/i, ''));
        for (const p of parts) {
          const norm = p
            .replace(/pohištvom/i, 'Pohištvo')
            .replace(/elektroniko/i, 'Elektronika')
            .replace(/gospodinjskimi aparati/i, 'Gospodinjski aparati')
            .replace(/belo tehniko/i, 'Bela tehnika');
          addCategoryCandidate(norm);
        }
      }
    }

    // 1b. Scan department links (skipping utility/account/blog links)
    $('a').each((_, el) => {
      const href = $(el).attr('href') || '';
      if (UTILITY_HREF_REGEX.test(href)) return;
      const txt = $(el).text().trim().replace(/\s+/g, ' ');
      if (
        href.includes('pohistvo') ||
        href.includes('bela-tehnika') ||
        href.includes('kuhinj') ||
        href.includes('spalnic') ||
        href.includes('dnevne') ||
        href.includes('racunal') ||
        href.includes('telefon') ||
        href.includes('avdio') ||
        href.includes('televiz') ||
        href.includes('aparati') ||
        href.includes('kategori') ||
        href.includes('oddelek')
      ) {
        if (txt && txt.length >= 3 && txt.length <= 40) {
          addCategoryCandidate(txt);
        }
      }
    });

    $('nav a, [class*="cat"] a, [class*="nav"] a, [class*="menu"] a').each((_, el) => {
      const href = $(el).attr('href') || '';
      if (UTILITY_HREF_REGEX.test(href)) return;
      const txt = $(el).text();
      if (txt) addCategoryCandidate(txt);
    });

    const metaKeywords = $('meta[name="keywords"]').attr('content') || '';
    if (metaKeywords) {
      metaKeywords.split(',').forEach(addCategoryCandidate);
    }

    // 1c. Augment with canonical categories from known brands to ensure core departments are prominently placed
    const knownCats = getKnownBrandCategories(this.cleanDomain);
    if (knownCats && knownCats.length > 0) {
      for (let i = knownCats.length - 1; i >= 0; i--) {
        const kc = knownCats[i];
        const lower = kc.toLowerCase();
        const existingIdx = detectedCategories.findIndex((c) => c.toLowerCase() === lower);
        if (existingIdx !== -1) {
          detectedCategories.splice(existingIdx, 1);
        }
        detectedCategories.unshift(kc);
        seenCategories.add(lower);
      }
    }

    // Measure semantic HTML structure & navigation internal links BEFORE stripping nav/footer for clean body wordCount
    const semanticElements: Record<string, number> = {};
    ['main', 'article', 'section', 'aside', 'header', 'footer'].forEach((tag) => {
      const count = $(tag).length;
      if (count > 0) semanticElements[tag] = count;
    });

    // Extract authority outbound links from the full page (including <footer>, where AJPES/gov/registry links live)
    const outboundAuthorityLinks: string[] = [];
    const authorityDomains = locale.authorityDomains;
    $('a[href]').each((_, el) => {
      const href = $(el).attr('href') || '';
      try {
        if (href.startsWith('http://') || href.startsWith('https://')) {
          const parsedLink = new URL(href);
          const linkDomain = parsedLink.hostname.toLowerCase();
          if (!linkDomain.includes(this.cleanDomain)) {
            const isAuth = authorityDomains.some((d) => linkDomain.endsWith(d) || linkDomain === d);
            if (isAuth && !outboundAuthorityLinks.includes(href)) {
              outboundAuthorityLinks.push(href);
            }
          }
        }
      } catch {
        // ignore malformed hrefs
      }
    });

    // Extract candidate internal links from homepage navigation & body before stripping nav/footer
    const candidateInternalLinks: string[] = [];
    $('a[href]').each((_, el) => {
      const href = $(el).attr('href');
      if (href && !href.startsWith('#') && !href.startsWith('mailto:') && !href.startsWith('tel:') && !href.startsWith('javascript:')) {
        try {
          const resolved = new URL(href, finalUrl).href;
          if (new URL(resolved).hostname.replace(/^www\./, '') === this.cleanDomain) {
            candidateInternalLinks.push(resolved);
          }
        } catch {
          // ignore
        }
      }
    });

    // Extract JSON-LD before removing <script> tags
    const schemaTypes: string[] = [];
    const sameAsLinks: string[] = [];
    const extractData = (obj: any) => {
      if (!obj) return;
      if (obj['@type']) {
        if (Array.isArray(obj['@type'])) schemaTypes.push(...obj['@type']);
        else schemaTypes.push(String(obj['@type']));
      }
      if (obj.sameAs) {
        if (Array.isArray(obj.sameAs)) {
          obj.sameAs.forEach((item: any) => {
            if (typeof item === 'string') sameAsLinks.push(item);
          });
        } else if (typeof obj.sameAs === 'string') {
          sameAsLinks.push(obj.sameAs);
        }
      }
      if (obj['@graph'] && Array.isArray(obj['@graph'])) {
        obj['@graph'].forEach(extractData);
      }
    };
    $('script[type="application/ld+json"]').each((_, el) => {
      try {
        const raw = $(el).text() || $(el).html();
        if (raw) extractData(JSON.parse(raw));
      } catch {
        // ignore JSON-LD parse errors
      }
    });

    // Clean noise after structural/footer/script signals have been captured
    $('script, style, noscript, svg, iframe, nav, footer').remove();

    // Infer detected industry
    const fullTextSample = `${pageTitle} ${metaDescription} ${detectedCategories.join(' ')}`.toLowerCase();
    let detectedIndustry = 'Splošna ponudba in storitve';
    if (/pohištv|ležišč|vzmetnic|kuhinj|sedežn/i.test(fullTextSample) && /elektronik|bela tehnika|računalnik/i.test(fullTextSample)) {
      detectedIndustry = 'Pohištvo, elektronika in bela tehnika';
    } else if (/pohištv|salon pohištva|vzmetnic|ležišč|kuhinj/i.test(fullTextSample)) {
      detectedIndustry = 'Pohištvo in oprema za dom';
    } else if (/elektronik|bela tehnika|računalnik|telefon|trgovin|shop|televizor|prenosnik|gaming|gospodinjsk|avdio/i.test(fullTextSample)) {
      detectedIndustry = 'Trgovina z elektroniko, IT in belo tehniko';
    } else if (/dopolnil|vitamin|zdravj|hujšanj|farmac|kolagen|vitalnost/i.test(fullTextSample)) {
      detectedIndustry = 'Prehranska dopolnila in zdravje';
    } else if (/spletne strani|trgovin|digitalni|marketing|razvoj|agencij|b2b|seo|programiranj/i.test(fullTextSample)) {
      detectedIndustry = 'Digitalne storitve, razvoj in marketing';
    } else if (/goriv|bencin|energij|elektromobilnost|plin/i.test(fullTextSample)) {
      detectedIndustry = 'Energetika, goriva in mobilnost';
    } else if (/zavarovanj|kredit|financ|bank/i.test(fullTextSample)) {
      detectedIndustry = 'Finančne in zavarovalniške storitve';
    }

    // Headings
    const headings: { tag: string; text: string }[] = [];
    const qaHeadings: string[] = [];
    $('h1, h2, h3, h4, h5, h6').each((_, el) => {
      const tag = (el.tagName || '').toLowerCase();
      const text = $(el).text().trim().replace(/\s+/g, ' ');
      if (text.length > 2 && text.length < 200) {
        headings.push({ tag, text });
        if (text.endsWith('?') || /^(kaj|kako|zakaj|kdaj|kdo|kje|ali|what|how|why|when|who|where|is|can)\b/i.test(text)) {
          qaHeadings.push(text);
        }
      }
    });

    // Word count from clean body
    const bodyText = $('body').text().replace(/\s+/g, ' ').trim();
    const words = bodyText.split(/\s+/).filter((w) => w.length > 1);
    const wordCount = words.length;

    // Direct regex JSON-LD fallback on raw HTML (in case SPA/Firecrawl rawHtml had unparsed script tags)
    if (schemaTypes.length === 0) {
      const jsonLdRegex = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
      let jsonMatch: RegExpExecArray | null;
      while ((jsonMatch = jsonLdRegex.exec(html)) !== null) {
        try {
          const raw = jsonMatch[1]?.trim();
          if (raw) {
            extractData(JSON.parse(raw));
          }
        } catch {}
      }
    }

    // 3. Fallback: if schemaTypes is empty, perform quick direct fetch of initial SSR HTML
    if (schemaTypes.length === 0) {
      try {
        const directRes = await safeFetch(finalUrl, {
          headers: { 'User-Agent': CHROME_UA },
          signal: AbortSignal.timeout(4000),
        });
        if (directRes.ok) {
          const directHtml = await directRes.text();
          const $direct = cheerio.load(directHtml);
          $direct('script[type="application/ld+json"]').each((_, el) => {
            const raw = $direct(el).text() || $direct(el).html();
            if (raw) {
              try {
                extractData(JSON.parse(raw));
              } catch {}
            }
          });
          let directMatch: RegExpExecArray | null;
          const directRegex = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
          while ((directMatch = directRegex.exec(directHtml)) !== null) {
            try {
              if (directMatch[1]) extractData(JSON.parse(directMatch[1]));
            } catch {}
          }
          if (outboundAuthorityLinks.length === 0) {
            $direct('a[href]').each((_, el) => {
              const href = $direct(el).attr('href') || '';
              try {
                if (href.startsWith('http://') || href.startsWith('https://')) {
                  const linkDomain = new URL(href).hostname.toLowerCase();
                  if (!linkDomain.includes(this.cleanDomain)) {
                    const isAuth = authorityDomains.some((d) => linkDomain.endsWith(d) || linkDomain === d);
                    if (isAuth && !outboundAuthorityLinks.includes(href)) {
                      outboundAuthorityLinks.push(href);
                    }
                  }
                }
              } catch {}
            });
          }
        }
      } catch {
        // direct fallback fails silently
      }
    }

    // Also include sameAs links referencing official authorities (e.g. AJPES, Bizi, Wikipedia)
    sameAsLinks.forEach((link) => {
      try {
        if (link.startsWith('http://') || link.startsWith('https://')) {
          const parsedLink = new URL(link);
          const linkDomain = parsedLink.hostname.toLowerCase();
          if (!linkDomain.includes(this.cleanDomain)) {
            const isAuth = authorityDomains.some((d) => linkDomain.endsWith(d) || linkDomain === d);
            if (isAuth && !outboundAuthorityLinks.includes(link)) {
              outboundAuthorityLinks.push(link);
            }
          }
        }
      } catch {
        // ignore malformed URLs
      }
    });

    // semanticElements already measured before noise/footer removal above

    // Tables & lists
    const tablesCount = $('table').length;
    const listsCount = $('ul, ol').length;

    // Images
    const imagesTotal = $('img').length;
    let imagesWithAlt = 0;
    $('img').each((_, el) => {
      const alt = $(el).attr('alt');
      if (alt && alt.trim().length > 0) imagesWithAlt++;
    });

    // Freshness signals
    const hasFreshnessSignal =
      $('time').length > 0 ||
      Boolean($('meta[property="article:modified_time"]').attr('content')) ||
      Boolean($('meta[property="article:published_time"]').attr('content')) ||
      /posodobljeno|updated|published|last modified|datum objave/i.test(bodyText.slice(0, 3000));

    // OpenGraph
    const hasOpenGraph = $('meta[property^="og:"]').length > 0;

    // FAQ section
    const hasFaqSection =
      qaHeadings.length >= 2 ||
      schemaTypes.includes('FAQPage') ||
      $('.faq, #faq, [class*="faq"]').length > 0;

    // RAG Clean Content Ratio (text vs raw HTML size)
    const rawHtmlBytes = Buffer.byteLength(html, 'utf-8');
    const cleanTextBytes = Buffer.byteLength(bodyText, 'utf-8');
    const ragCleanRatio = rawHtmlBytes > 0 ? Math.min(100, Math.round((cleanTextBytes / rawHtmlBytes) * 1000) / 10) : 0;

    // Fact & Statistics Density (Fakturna gostota)
    // Matches prices (€, EUR, USD, $), percentages, dates, numbers with units (kg, GB, kW, let, dni, etc.), phone/tax IDs
    const factRegex = /(?:\d+[\.,]?\d*\s*(?:€|eur|usd|\$|%|kg|g|km|m|cm|mm|gb|tb|mb|w|kw|v|mah|ah|let|dni|ur|min))|(?:(?:€|eur|\$)\s*\d+[\.,]?\d*)|(?:\b(?:19\d\d|20\d\d)\b)|(?:\b\d{1,2}\.\s*\d{1,2}\.\s*\d{4}\b)|(?:\b(?:si)?\d{8}\b)/gi;
    const factMatches = bodyText.match(factRegex) || [];
    const factCount = factMatches.length;
    // Facts per 100 words (normalized to a score: 5 facts per 100 words = 50%, 10 facts = 100%)
    const factDensityRatio = words.length > 0 ? Math.min(100, Math.round((factCount / words.length) * 1000) / 10) : 0;

    // Direct Answer / AEO paragraph structure
    // Check paragraphs immediately following H2/H3 headings (or in same section container)
    let directAnswerScore = 0;
    let headingsEvaluated = 0;
    $('h2, h3').each((_, el) => {
      headingsEvaluated++;
      let nextP = $(el).next('p').text().trim();
      if (!nextP) {
        nextP = $(el).parent().find('p').first().text().trim();
      }
      if (nextP) {
        const pWords = nextP.split(/\s+/).filter(Boolean).length;
        if (pWords >= 15 && pWords <= 90) {
          directAnswerScore += 15;
        }
      }
    });
    directAnswerScore = Math.min(100, Math.max(10, directAnswerScore));
    if (qaHeadings.length > 0) directAnswerScore = Math.min(100, directAnswerScore + 15);
    if (hasFaqSection) directAnswerScore = Math.min(100, directAnswerScore + 20);
    if (schemaTypes.includes('FAQPage')) directAnswerScore = Math.min(100, directAnswerScore + 25);

    // candidateInternalLinks already captured before <nav>/<footer> removal above

    // Concurrent checks: /llms.txt, /llms-full.txt, /robots.txt, /sitemap.xml
    const [llmsTxtStatus, llmsFullTxtStatus, robotsTxtStatus, sitemapStatus] = await Promise.all([
      this.checkLlmsTxt(finalUrl),
      this.checkLlmsFullTxt(finalUrl),
      this.checkRobotsTxt(finalUrl),
      this.checkSitemap(finalUrl),
    ]);

    // Deep Subpage Crawling (Sitemap + Priority Navigation links)
    const subpagePool = Array.from(new Set([...(sitemapStatus.sampleUrls || []), ...candidateInternalLinks]));
    const deepCrawl = await this.crawlSubpages(finalUrl, subpagePool);
    const mergedSchemaTypes = Array.from(new Set([...schemaTypes, ...deepCrawl.additionalSchemas]));
    const mergedHeadings = [...headings, ...deepCrawl.additionalHeadings];

    // Live AI Bot WAF probes with awareness of robots.txt rules
    const aiBotProbes = await this.checkAiBotsWaf(finalUrl, robotsTxtStatus?.botDetails);

    return {
      url: this.targetUrl,
      finalUrl,
      statusCode: 200,
      wordCount,
      hasSchema: mergedSchemaTypes.length > 0,
      schemaTypes: mergedSchemaTypes,
      pageTitle,
      metaDescription,
      headings: mergedHeadings,
      headingsCount: mergedHeadings.length,
      qaHeadings,
      outboundAuthorityLinks,
      outboundAuthorityLinksCount: outboundAuthorityLinks.length,
      hasFaqSection,
      hasFreshnessSignal,
      hasOpenGraph,
      semanticElements,
      imagesTotal,
      imagesWithAlt,
      tablesCount,
      listsCount,
      llmsTxtFound: llmsTxtStatus.found,
      llmsTxtUrl: llmsTxtStatus.url,
      llmsTxtFullFound: llmsFullTxtStatus.found,
      llmsTxtFullUrl: llmsFullTxtStatus.url,
      robotsTxt: robotsTxtStatus,
      sitemap: sitemapStatus,
      fetchMethod: method,
      fetchTimeMs,
      responseSizeKb: Math.round(Buffer.byteLength(html, 'utf-8') / 1024),
      warnings: [],
      detectedCategories: Array.from(new Set(detectedCategories)).slice(0, 10),
      detectedIndustry,
      aiBotProbes,
      ragCleanRatio,
      factDensityRatio,
      factCount,
      directAnswerScore,
      sameAsLinks: Array.from(new Set(sameAsLinks)),
      suggestedCompetitors: SiteCrawler.suggestCompetitors(this.cleanDomain, detectedIndustry, detectedCategories),
      subpagesAudited: deepCrawl.subpagesAudited,
      subpagesCount: deepCrawl.subpagesAudited.length,
      deepContentText: deepCrawl.deepContentText,
    };
  }

  static suggestCompetitors(
    domain: string,
    industry?: string,
    categories: string[] = []
  ): { name: string; domain?: string; reason?: string }[] {
    const d = domain.toLowerCase().replace(/^www\./, '');
    const combined = `${d} ${industry || ''} ${categories.join(' ')}`.toLowerCase();
    const suggestions: { name: string; domain?: string; reason?: string }[] = [];

    const addSuggestion = (name: string, compDomain: string, reason: string) => {
      if (
        !d.includes(compDomain.replace(/^www\./, '').replace(/\..*$/, '')) &&
        !suggestions.some((s) => s.name.toLowerCase() === name.toLowerCase())
      ) {
        suggestions.push({ name, domain: compDomain, reason });
      }
    };

    if (
      combined.includes('elektronik') ||
      combined.includes('bela tehnika') ||
      combined.includes('racunalnik') ||
      combined.includes('telefon') ||
      combined.includes('tv') ||
      d.includes('bigbang') ||
      d.includes('mimovrste') ||
      d.includes('harveynorman') ||
      d.includes('shoppster')
    ) {
      addSuggestion('Big Bang', 'bigbang.si', 'Vodilni trgovec z zabavno elektroniko in belo tehniko');
      addSuggestion('Mimovrste', 'mimovrste.com', 'Največja slovenska spletna trgovina');
      addSuggestion('Shoppster', 'shoppster.si', 'Regijska e-trgovina in spletno nakupovanje');
      addSuggestion('Harvey Norman', 'harveynorman.si', 'Mednarodna trgovina z elektroniko in pohištvom');
      addSuggestion('EnaA', 'enaa.com', 'Prva slovenska spletna trgovina z IT opremo');
      addSuggestion('Merkur', 'merkur.si', 'Tehnični trgovski center za dom in mojstre');
    } else if (
      combined.includes('agencij') ||
      combined.includes('splet') ||
      combined.includes('razvoj') ||
      combined.includes('digital') ||
      combined.includes('softver') ||
      combined.includes('aplikacij') ||
      combined.includes('studio') ||
      combined.includes('kodo') ||
      d.includes('mashina') ||
      d.includes('optiweb')
    ) {
      addSuggestion('Optiweb', 'optiweb.com', 'Vodilna agencija za digitalni razvoj in e-commerce');
      addSuggestion('Mashina Studio', 'mashina-studio.eu', 'Razvoj internih aplikacij in AI orodij po meri');
      addSuggestion('Red Orbit', 'red-orbit.com', 'Specialisti za digitalno analitiko in performance marketing');
      addSuggestion('Renderspace', 'renderspace.si', 'Uveljavljena digitalna agencija za večje naročnike');
      addSuggestion('Dhimahi', 'dhimahi.com', 'Razvoj naprednih spletnih rešitev in aplikacij');
      addSuggestion('Innovatif', 'innovatif.com', 'Kreativna digitalna agencija za B2B in B2C rešitve');
      addSuggestion('Kalmia', 'kalmia.si', 'Inženiring spletnih aplikacij in integracij');
    } else if (
      combined.includes('dopolnil') ||
      combined.includes('vitamin') ||
      combined.includes('zdravj') ||
      combined.includes('vital') ||
      d.includes('sensilab') ||
      d.includes('malinca')
    ) {
      addSuggestion('Sensilab', 'sensilab.si', 'Vodilna znamka naravnih prehranskih dopolnil');
      addSuggestion('Malinca', 'malinca.si', 'Slovenska spletna trgovina z zdravo prehrano in kozmetiko');
      addSuggestion("Nature's Finest (Nutrisslim)", 'nutrisslim.com', 'Naravna superživila in dopolnila za vitalnost');
      addSuggestion('Biostile', 'biostile.si', 'Prehranska dopolnila in svetovanje za zdrav življenjski slog');
      addSuggestion('Lekarnar', 'lekarnar.com', 'Spletna lekarna in medicinski pripomočki');
    } else if (
      combined.includes('goriv') ||
      combined.includes('energij') ||
      combined.includes('polnilnic') ||
      d.includes('petrol') ||
      d.includes('mol')
    ) {
      addSuggestion('Petrol', 'petrol.si', 'Največje energetsko podjetje in veriga bencinskih servisov');
      addSuggestion('MOL Slovenija', 'mol.si', 'Regijski ponudnik goriv in prodajnih mest');
      addSuggestion('Shell Slovenija', 'shell.si', 'Globalna mreža bencinskih servisov');
      addSuggestion('GEN-I', 'gen-i.si', 'Vodilni dobavitelj električne energije in sončnih elektrarn');
    } else if (
      combined.includes('pohistv') ||
      combined.includes('dom') ||
      combined.includes('spaln') ||
      d.includes('lesnina') ||
      d.includes('ikea')
    ) {
      addSuggestion('Lesnina XXXL', 'xxxlesnina.si', 'Trgovski centri s pohištvom in opremo za dom');
      addSuggestion('IKEA Slovenija', 'ikea.com/si', 'Skandinavsko oblikovano pohištvo in dodatki');
      addSuggestion('JYSK', 'jysk.si', 'Ugodno pohištvo, ležišča in vrtna oprema');
      addSuggestion('Mömax', 'moemax.si', 'Sodobno trendovsko pohištvo po ugodnih cenah');
    } else {
      addSuggestion('Vodilni regijski ponudnik', '', 'Glavni nacionalni konkurent z zanesljivimi referencami');
      addSuggestion('Specializirana alternativa', '', 'Konkurent s poudarkom na hitrem odzivu in prilagoditvah');
    }

    return suggestions;
  }

  private async checkLlmsFullTxt(pageUrl: string): Promise<{ found: boolean; url: string }> {
    try {
      const origin = new URL(pageUrl).origin;
      const testUrl = `${origin}/llms-full.txt`;
      const res = await safeFetch(testUrl, {
        method: 'HEAD',
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok && (res.headers.get('content-type') || '').includes('text')) {
        return { found: true, url: testUrl };
      }
    } catch {
      // ignore
    }
    return { found: false, url: '' };
  }

  private async checkAiBotsWaf(
    pageUrl: string,
    robotsBotDetails?: Record<string, boolean>
  ): Promise<import('../types').AIBotProbeResult[]> {
    const results: import('../types').AIBotProbeResult[] = [];

    await Promise.all(
      AI_CRAWLERS.map(async (bot) => {
        const start = Date.now();
        const allowedInRobots = robotsBotDetails ? robotsBotDetails[bot.botName] !== false : true;
        try {
          const res = await safeFetch(pageUrl, {
            method: 'HEAD',
            headers: {
              'User-Agent': bot.userAgent,
              'Accept': 'text/html,application/xhtml+xml,*/*',
            },
            signal: AbortSignal.timeout(4500),
          });

          const latencyMs = Date.now() - start;
          const status = res.status;
          const serverHeader = (res.headers.get('server') || '').toLowerCase();
          const cfRay = res.headers.get('cf-ray');

          const isCloudflare = serverHeader.includes('cloudflare') || Boolean(cfRay);
          const isBlocked = status === 403 || (status === 503 && isCloudflare) || status === 429;
          const isAccessible = status >= 200 && status < 400;

          const wafType: 'none' | 'cloudflare' | 'generic_waf' | 'rate_limit' = isCloudflare
            ? 'cloudflare'
            : status === 429
            ? 'rate_limit'
            : isBlocked
            ? 'generic_waf'
            : 'none';

          const verifiedBotRuleRecommended = Boolean(isCloudflare && isBlocked);

          let diagnosticNote = 'Dostop omogočen (status 200)';
          if (isBlocked) {
            if (isCloudflare) {
              diagnosticNote = allowedInRobots
                ? 'Cloudflare WAF izziva neoverjen IP (403). Ker robots.txt dovoljuje dostop, preverite pravilo »Allow Verified Bots« v Cloudflaru.'
                : 'Blokirano s strani Cloudflare WAF in robots.txt (403)';
            } else if (status === 429) {
              diagnosticNote = 'Strežnik je sprožil omejitev števila zahtevkov (Rate limit 429)';
            } else {
              diagnosticNote = `Strežnik zavrača AI pajka s statusom ${status} Forbidden`;
            }
          } else if (!isAccessible) {
            diagnosticNote = `Strežnik je vrnil kodo ${status}`;
          }

          results.push({
            botName: bot.botName,
            userAgent: bot.userAgent,
            category: bot.category,
            allowedInRobotsTxt: allowedInRobots,
            httpStatus: status,
            isAccessible,
            isBlockedByWaf: isBlocked,
            latencyMs,
            diagnosticNote,
            isCloudflare,
            wafType,
            verifiedBotRuleRecommended,
          });
        } catch (err: any) {
          results.push({
            botName: bot.botName,
            userAgent: bot.userAgent,
            category: bot.category,
            allowedInRobotsTxt: allowedInRobots,
            httpStatus: 0,
            isAccessible: false,
            isBlockedByWaf: false,
            latencyMs: Date.now() - start,
            diagnosticNote: `Povezava potekla ali omrežna napaka: ${err?.message || 'Timeout'}`,
            isCloudflare: false,
            wafType: 'none',
            verifiedBotRuleRecommended: false,
          });
        }
      })
    );

    return results;
  }

  private async checkLlmsTxt(pageUrl: string): Promise<{ found: boolean; url: string }> {
    try {
      const origin = new URL(pageUrl).origin;
      const testUrl = `${origin}/llms.txt`;
      const res = await safeFetch(testUrl, {
        method: 'HEAD',
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok && (res.headers.get('content-type') || '').includes('text')) {
        return { found: true, url: testUrl };
      }
    } catch {
      // ignore
    }
    return { found: false, url: '' };
  }

  private async checkRobotsTxt(pageUrl: string) {
    try {
      const origin = new URL(pageUrl).origin;
      const testUrl = `${origin}/robots.txt`;
      const res = await safeFetch(testUrl, {
        method: 'GET',
        signal: AbortSignal.timeout(4000),
      });

      if (!res.ok) {
        const botDetails: Record<string, boolean> = {};
        AI_CRAWLERS.forEach((b) => (botDetails[b.botName] = true));
        return {
          found: false,
          url: testUrl,
          gptBotAllowed: true,
          claudeBotAllowed: true,
          perplexityBotAllowed: true,
          googleExtendedAllowed: true,
          allBotsDisallowed: false,
          rawRulesSummary: 'robots.txt ni bil najden (privzeto odprt za vse AI agente)',
          botDetails,
        };
      }

      const text = await res.text();
      return this.parseRobotsTxt(text, testUrl);
    } catch {
      const botDetails: Record<string, boolean> = {};
      AI_CRAWLERS.forEach((b) => (botDetails[b.botName] = true));
      return {
        found: false,
        url: '',
        gptBotAllowed: true,
        claudeBotAllowed: true,
        perplexityBotAllowed: true,
        googleExtendedAllowed: true,
        allBotsDisallowed: false,
        botDetails,
      };
    }
  }

  private parseRobotsTxt(content: string, url: string) {
    const lines = content.split('\n').map((l) => l.trim());
    let currentAgent = '';
    const agentRules: Record<string, { allow: string[]; disallow: string[] }> = {};

    for (const line of lines) {
      if (line.startsWith('#') || !line) continue;
      const colonIdx = line.indexOf(':');
      if (colonIdx === -1) continue;

      const directive = line.slice(0, colonIdx).trim().toLowerCase();
      const val = line.slice(colonIdx + 1).trim();

      if (directive === 'user-agent') {
        currentAgent = val.toLowerCase();
        if (!agentRules[currentAgent]) {
          agentRules[currentAgent] = { allow: [], disallow: [] };
        }
      } else if (directive === 'disallow' && currentAgent) {
        agentRules[currentAgent].disallow.push(val);
      } else if (directive === 'allow' && currentAgent) {
        agentRules[currentAgent].allow.push(val);
      }
    }

    const starRules = agentRules['*'] || { allow: [], disallow: [] };
    const allDisallowed = starRules.disallow.includes('/') && !starRules.allow.includes('/');

    const isBotAllowed = (botToken: string) => {
      const token = botToken.toLowerCase();
      const specific = agentRules[token];
      if (specific) {
        if (specific.disallow.includes('/') && !specific.allow.includes('/')) return false;
        if (specific.allow.includes('/')) return true;
      }
      return !allDisallowed;
    };

    const gptBotAllowed = isBotAllowed('gptbot');
    const oaiSearchBotAllowed = isBotAllowed('oai-searchbot');
    const chatgptUserAllowed = isBotAllowed('chatgpt-user');
    const claudeBotAllowed = isBotAllowed('claudebot');
    const claudeSearchBotAllowed = isBotAllowed('claude-searchbot');
    const perplexityBotAllowed = isBotAllowed('perplexitybot');
    const perplexityUserAllowed = isBotAllowed('perplexity-user');
    const googleExtendedAllowed = isBotAllowed('google-extended');

    const botDetails: Record<string, boolean> = {};
    let blockedCount = 0;
    for (const b of AI_CRAWLERS) {
      const allowed = isBotAllowed(b.robotsToken);
      botDetails[b.botName] = allowed;
      if (!allowed) blockedCount++;
    }

    const summary = blockedCount > 0
      ? `Opozorilo: robots.txt blokira ${blockedCount} od ${AI_CRAWLERS.length} AI pajkov!`
      : `robots.txt dovoljuje dostop vsem ${AI_CRAWLERS.length} AI pajkom.`;

    return {
      found: true,
      url,
      gptBotAllowed,
      claudeBotAllowed,
      perplexityBotAllowed,
      googleExtendedAllowed,
      oaiSearchBotAllowed,
      chatgptUserAllowed,
      claudeSearchBotAllowed,
      perplexityUserAllowed,
      allBotsDisallowed: allDisallowed,
      rawRulesSummary: summary,
      botDetails,
    };
  }

  private async checkSitemap(pageUrl: string) {
    try {
      const origin = new URL(pageUrl).origin;
      const testUrl = `${origin}/sitemap.xml`;
      const res = await safeFetch(testUrl, {
        method: 'GET',
        signal: AbortSignal.timeout(4000),
      });

      if (res.ok) {
        const text = await res.text();
        const hasXmlSitemap = text.includes('<urlset') || text.includes('<sitemapindex');
        const locRegex = /<loc>\s*(https?:\/\/[^\s<]+)\s*<\/loc>/gi;
        const urls: string[] = [];
        let m: RegExpExecArray | null;
        while ((m = locRegex.exec(text)) !== null) {
          urls.push(m[1].trim());
          if (urls.length >= 100) break;
        }

        return {
          found: true,
          url: testUrl,
          urlsCount: urls.length > 0 ? urls.length : (hasXmlSitemap ? 1 : 0),
          sampleUrls: urls.slice(0, 20),
        };
      }
    } catch {
      // ignore
    }
    return { found: false, url: '', urlsCount: 0, sampleUrls: [] };
  }

  private async crawlSubpages(
    baseUrl: string,
    candidateUrls: string[]
  ): Promise<{
    subpagesAudited: { url: string; pageTitle: string; wordCount: number; schemaTypes: string[] }[];
    additionalSchemas: string[];
    additionalHeadings: { tag: string; text: string }[];
    deepContentText: string;
  }> {
    const results = {
      subpagesAudited: [] as { url: string; pageTitle: string; wordCount: number; schemaTypes: string[] }[],
      additionalSchemas: [] as string[],
      additionalHeadings: [] as { tag: string; text: string }[],
      deepContentText: '',
    };

    if (!Array.isArray(candidateUrls) || candidateUrls.length === 0) {
      return results;
    }

    const PRIORITY_KEYWORD_REGEX =
      /(o-nas|about|kdo-smo|podjetje|storitve|services|izdelki|products|ponudba|trgovina|shop|cenik|pricing|garancija|warranty|dostava|shipping|kontakt|contact|faq|pomoc)/i;

    const selectedUrls = Array.from(new Set(candidateUrls))
      .filter((u) => {
        try {
          const parsed = new URL(u);
          const domain = parsed.hostname.toLowerCase().replace(/^www\./, '');
          return domain === this.cleanDomain && PRIORITY_KEYWORD_REGEX.test(parsed.pathname);
        } catch {
          return false;
        }
      })
      .slice(0, 3);

    if (selectedUrls.length === 0) {
      return results;
    }

    await Promise.allSettled(
      selectedUrls.map(async (subUrl) => {
        try {
          const res = await safeFetch(subUrl, {
            headers: {
              'User-Agent': CHROME_UA,
              'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            },
            signal: AbortSignal.timeout(4000),
          });
          if (!res.ok) return;
          const html = await res.text();
          const $ = cheerio.load(html);

          const title = $('title').text().trim() || $('meta[property="og:title"]').attr('content') || '';

          // Extract text
          $('script, style, nav, footer, noscript').remove();
          const bodyText = $('body').text().replace(/\s+/g, ' ').trim();
          const words = bodyText ? bodyText.split(/\s+/).length : 0;

          // Extract Schema types
          const schemas: string[] = [];
          $('script[type="application/ld+json"]').each((_, el) => {
            try {
              const parsed = JSON.parse($(el).html() || '{}');
              const extractTypes = (obj: any) => {
                if (!obj) return;
                if (obj['@type']) {
                  if (Array.isArray(obj['@type'])) schemas.push(...obj['@type']);
                  else schemas.push(obj['@type']);
                }
                if (Array.isArray(obj['@graph'])) obj['@graph'].forEach(extractTypes);
              };
              extractTypes(parsed);
            } catch {
              // ignore
            }
          });

          // Extract headings
          const subHeadings: { tag: string; text: string }[] = [];
          $('h1, h2, h3').each((_, el) => {
            const tag = el.tagName.toLowerCase();
            const text = $(el).text().trim();
            if (text.length >= 3 && text.length <= 120) {
              subHeadings.push({ tag, text });
            }
          });

          results.subpagesAudited.push({
            url: subUrl,
            pageTitle: title,
            wordCount: words,
            schemaTypes: Array.from(new Set(schemas)),
          });
          results.additionalSchemas.push(...schemas);
          results.additionalHeadings.push(...subHeadings.slice(0, 5));
          results.deepContentText += `\n\n[PODSTRAN: ${subUrl}]: ${bodyText.slice(0, 1500)}`;
        } catch {
          // ignore individual subpage failure
        }
      })
    );

    return results;
  }

  private mockResult(reason: string): CrawlResult {
    const lowerDom = this.cleanDomain.toLowerCase();
    let mockIndustry = 'Splošna ponudba in storitve';
    const mockCategories: string[] = [];

    if (lowerDom.includes('bigbang') || lowerDom.includes('mimovrste')) {
      mockIndustry = 'Trgovina z elektroniko, IT in belo tehniko';
      mockCategories.push('Bela tehnika', 'Računalniki in oprema', 'TV in avdio', 'Pametni telefoni', 'Gaming');
    } else if (lowerDom.includes('sensilab')) {
      mockIndustry = 'Prehranska dopolnila in zdrav življenjski slog';
      mockCategories.push('Prehranska dopolnila', 'Vitamini in minerali', 'Hujšanje in detox', 'Zdrav življenjski slog');
    } else if (lowerDom.includes('optiweb')) {
      mockIndustry = 'Digitalne agencije in razvoj spletnih trgovin';
      mockCategories.push('Izdelava spletnih trgovin', 'Digitalni marketing', 'B2B spletne rešitve');
    } else if (lowerDom.includes('petrol')) {
      mockIndustry = 'Energetika, goriva in mobilnost';
      mockCategories.push('Pogonska goriva', 'Električne polnilnice', 'Energetika za dom', 'Klub zvestobe');
    } else {
      mockCategories.push('Glavna ponudba', 'Kakovostni izdelki', 'Svetovanje in podpora');
    }

    return {
      url: this.targetUrl,
      finalUrl: this.targetUrl,
      statusCode: 200,
      wordCount: 420,
      hasSchema: false,
      schemaTypes: [],
      pageTitle: this.cleanDomain,
      metaDescription: `Predstavitev in ponudba za ${this.cleanDomain} v Sloveniji.`,
      headings: [
        { tag: 'h1', text: this.cleanDomain },
        ...mockCategories.map((c) => ({ tag: 'h2', text: c })),
      ],
      headingsCount: 1 + mockCategories.length,
      qaHeadings: [],
      outboundAuthorityLinks: [],
      outboundAuthorityLinksCount: 0,
      hasFaqSection: true,
      hasFreshnessSignal: true,
      hasOpenGraph: true,
      semanticElements: { main: 1, section: 2 },
      imagesTotal: 4,
      imagesWithAlt: 3,
      tablesCount: 1,
      listsCount: 2,
      llmsTxtFound: false,
      llmsTxtUrl: '',
      robotsTxt: {
        found: true,
        url: `${this.targetUrl}/robots.txt`,
        gptBotAllowed: true,
        claudeBotAllowed: true,
        perplexityBotAllowed: true,
        googleExtendedAllowed: true,
        allBotsDisallowed: false,
        rawRulesSummary: 'robots.txt dovoljuje dostop glavnim AI pajkom.',
        botDetails: Object.fromEntries(AI_CRAWLERS.map((b) => [b.botName, true])),
      },
      sitemap: {
        found: true,
        url: `${this.targetUrl}/sitemap.xml`,
        urlsCount: 12,
      },
      fetchMethod: 'mock',
      fetchTimeMs: 150,
      responseSizeKb: 45,
      warnings: [reason],
      detectedCategories: mockCategories,
      detectedIndustry: mockIndustry,
      aiBotProbes: AI_CRAWLERS.map((b) => ({
        botName: b.botName,
        userAgent: b.userAgent,
        category: b.category,
        allowedInRobotsTxt: true,
        httpStatus: 200,
        isAccessible: true,
        isBlockedByWaf: false,
        latencyMs: 120,
        diagnosticNote: 'Dostop omogočen (status 200)',
      })),
      ragCleanRatio: 14.5,
      factCount: 18,
      factDensityRatio: 4.2,
      directAnswerScore: 80,
      sameAsLinks: [],
      suggestedCompetitors: SiteCrawler.suggestCompetitors(this.cleanDomain, mockIndustry, mockCategories),
    };
  }
}