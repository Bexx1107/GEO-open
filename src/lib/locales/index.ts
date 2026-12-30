import { LocaleDefinition } from './types';
import { enLocale } from './en';
import { slLocale } from './sl';

export const LOCALES: Record<string, LocaleDefinition> = {
  en: enLocale,
  sl: slLocale,
};

export function getLocale(code: string = 'sl'): LocaleDefinition {
  return LOCALES[code.toLowerCase()] || slLocale;
}

export { enLocale, slLocale };
export * from './types';