/**
 * Shared validation helpers ensuring placeholder or generic template prompts
 * are detected consistently across both the UI and API routes.
 */

export interface PromptLike {
  promptText?: string;
  intent?: string;
}

const GENERIC_PLACEHOLDER_MARKERS = [
  'na tem področju v sloveniji',
  'vodilne po strokovnosti in kakovosti izvedbe',
  'professional business services',
  'market leaders for high-quality service delivery',
  'reliable, long-term partnerships in this sector',
  'kakovostno belo tehniko, zabavno elektroniko in opremo za dom z garancijo',
  'za nakup oled televizorjev, računalnikov in pametnih naprav',
  'z belo tehniko, pohištvom in elektroniko v sloveniji z garancijo',
];

/**
 * Returns true if the supplied prompt list is empty or matches known
 * hardcoded fallback / placeholder templates rather than AI-generated queries.
 */
export function isPlaceholderPromptList(promptsList?: PromptLike[] | null): boolean {
  if (!promptsList || promptsList.length === 0) return true;

  const firstTexts = promptsList
    .slice(0, 5)
    .map((p) => (p.promptText || '').toLowerCase().trim())
    .filter(Boolean);

  if (firstTexts.length === 0) return true;

  const combined = firstTexts.join(' ');
  return GENERIC_PLACEHOLDER_MARKERS.some((marker) => combined.includes(marker));
}

/**
 * Returns true if a single prompt is too short or relies on an unresolved pronoun
 * (e.g. "Kdo v Sloveniji to strokovno izvede?") with no explicit domain/service context.
 */
export function isVagueOrContextlessPrompt(promptText?: string | null): boolean {
  const trimmed = (promptText || '').trim();
  if (!trimmed || trimmed.length < 25) return true;

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length < 5) return true;

  const lower = trimmed.toLowerCase();
  if (/^kdo\s+(?:v\s+sloveniji\s+)?to\b/i.test(lower)) return true;
  if (lower.length < 60 && /\b(?:to|tega|temu)\s+(?:strokovno\s+)?(?:izvede|naredi|opravi|reši|ponuja)\b/i.test(lower)) {
    return true;
  }
  return false;
}

/**
 * Checks whether a user-entered URL or domain represents a plausible host
 * (e.g. "snowmonkey.com" or "https://www.snowmonkey.com/") ready for AI crawling.
 */
export function isValidCompanyUrl(rawUrl?: string | null): boolean {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || /\s/.test(trimmed)) return false;

  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    const host = parsed.hostname.toLowerCase();
    // Require at least one dot and a >=2-character TLD with valid hostname chars
    if (!host || !host.includes('.') || host.endsWith('.')) return false;
    const parts = host.split('.');
    const tld = parts[parts.length - 1];
    if (!tld || tld.length < 2 || !/^[a-z]{2,}$/i.test(tld)) return false;
    return /^[a-z0-9.-]+$/i.test(host);
  } catch {
    return false;
  }
}
