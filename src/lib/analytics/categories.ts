// ─── CATEGORY METADATA (Slovenian-first) ───
// The 16 GEO categories, grouped into 5 pillars. Labels live here so the
// whole dashboard reads from one place.

import type { CategoryKey } from '@/lib/types';

export type PillarKey = 'content' | 'data' | 'authority' | 'technical' | 'competitive';

export interface PillarMeta {
  key: PillarKey;
  label: string;
  tone: 'lavender' | 'mint' | 'peach' | 'sky' | 'butter' | 'rose';
}

export const PILLARS: Record<PillarKey, PillarMeta> = {
  content: { key: 'content', label: 'Vsebina', tone: 'lavender' },
  data: { key: 'data', label: 'Podatki', tone: 'mint' },
  authority: { key: 'authority', label: 'Avtoriteta', tone: 'peach' },
  technical: { key: 'technical', label: 'Tehnika', tone: 'sky' },
  competitive: { key: 'competitive', label: 'Konkurenca', tone: 'butter' },
};

export interface CategoryMeta {
  key: CategoryKey;
  label: string;
  short: string;
  pillar: PillarKey;
}

export const CATEGORIES: Record<CategoryKey, CategoryMeta> = {
  direct_answer: { key: 'direct_answer', label: 'Neposredni odgovori', short: 'Odgovori', pillar: 'content' },
  statistical_evidence: { key: 'statistical_evidence', label: 'Statistični dokazi', short: 'Statistika', pillar: 'data' },
  source_attribution: { key: 'source_attribution', label: 'Navedba virov', short: 'Viri', pillar: 'authority' },
  llms_txt_readiness: { key: 'llms_txt_readiness', label: 'Pripravljenost llms.txt', short: 'llms.txt', pillar: 'technical' },
  geo_content_opt: { key: 'geo_content_opt', label: 'GEO optimizacija vsebine', short: 'GEO vsebina', pillar: 'content' },
  ai_native_features: { key: 'ai_native_features', label: 'AI-native funkcije', short: 'AI-native', pillar: 'technical' },
  citability: { key: 'citability', label: 'Citabilnost', short: 'Citabilnost', pillar: 'authority' },
  answer_readiness: { key: 'answer_readiness', label: 'Pripravljenost odgovorov', short: 'Pripravljenost', pillar: 'content' },
  content_depth: { key: 'content_depth', label: 'Globina vsebine', short: 'Globina', pillar: 'content' },
  crawlability: { key: 'crawlability', label: 'Indeksiranje', short: 'Indeksiranje', pillar: 'technical' },
  understandability: { key: 'understandability', label: 'Razumljivost', short: 'Razumljivost', pillar: 'content' },
  trust_authority: { key: 'trust_authority', label: 'Zaupanje in avtoriteta', short: 'Zaupanje', pillar: 'authority' },
  performance: { key: 'performance', label: 'Zmogljivost', short: 'Zmogljivost', pillar: 'technical' },
  freshness: { key: 'freshness', label: 'Svežina', short: 'Svežina', pillar: 'data' },
  competitive_geo: { key: 'competitive_geo', label: 'Konkurenčni GEO', short: 'Konkurenca', pillar: 'competitive' },
  intl_ai_ecosystem: { key: 'intl_ai_ecosystem', label: 'Mednarodni AI ekosistem', short: 'Mednarodno', pillar: 'competitive' },
};

export const CATEGORY_ORDER: CategoryKey[] = Object.keys(CATEGORIES) as CategoryKey[];

export function categoryLabel(key: CategoryKey): string {
  return CATEGORIES[key]?.label ?? key;
}

export function categoryShort(key: CategoryKey): string {
  return CATEGORIES[key]?.short ?? key;
}

export function categoryPillar(key: CategoryKey): PillarMeta {
  const p = CATEGORIES[key]?.pillar ?? 'content';
  return PILLARS[p];
}

// ─── ENGINE METADATA ───

import type { SupportedEngine } from '@/lib/types';

export const ENGINE_LABELS: Record<SupportedEngine, string> = {
  chatgpt: 'ChatGPT',
  claude: 'Claude',
  gemini: 'Gemini',
  perplexity: 'Perplexity',
  copilot: 'Microsoft Copilot',
  google_aio: 'Google AIO',
  google_aimode: 'Google AI Mode',
  ollama: 'Ollama',
};

export const ENGINE_TONES: Record<SupportedEngine, 'lavender' | 'mint' | 'peach' | 'sky' | 'butter' | 'rose'> = {
  chatgpt: 'mint',
  claude: 'peach',
  gemini: 'sky',
  perplexity: 'lavender',
  copilot: 'sky',
  google_aio: 'butter',
  google_aimode: 'lavender',
  ollama: 'lavender',
};

export function engineLabel(engine: string): string {
  return ENGINE_LABELS[engine as SupportedEngine] ?? engine;
}

// ─── SOURCE CATEGORY METADATA ───

import type { CitationSourceCategory } from '@/lib/types';

export const SOURCE_CATEGORY_LABELS: Record<CitationSourceCategory, string> = {
  forum_community: 'Forumi in skupnosti',
  news_media: 'Novice in mediji',
  comparison_portal: 'Primerjalni portali',
  competitor_site: 'Konkurenčne strani',
  target_site: 'Lastna stran',
  authority_directory: 'Avtoritetni imeniki',
  other: 'Drugo',
};

export function sourceCategoryLabel(cat: CitationSourceCategory): string {
  return SOURCE_CATEGORY_LABELS[cat] ?? cat;
}
