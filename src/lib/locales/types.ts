import { CategoryKey } from '../types';

export interface FixTemplate {
  title: string;
  action: string;
  proof: string;
  points: number;
  effort: 'low' | 'medium' | 'high';
  beforeAfter?: { before: string; after: string };
}

export interface LocaleDefinition {
  code: string;
  name: string;
  authorityDomains: string[];
  hedgePhrases: string[];
  falseMentionPatterns: (brandRegexSafe: string) => RegExp[];
  positiveWords: string[];
  negativeWords: string[];
  industryKeywords: Record<string, string[]>;
  categoryLabels: Record<CategoryKey, string>;
  categoryDescriptions: Record<CategoryKey, string>;
  fixTemplates: Record<CategoryKey, FixTemplate>;
  buildPrompts: (brand: string, industry: string, location: string, keywords: string[]) => { promptText: string; intent: string; priority: string }[];
}
