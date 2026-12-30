'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { translations, Language } from './translations';

interface LanguageContextType {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (path: string, params?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

/**
 * Default UI language for GEO-open is English ('en').
 */
export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>('en');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('geo_open_ui_lang');
      if (saved === 'en' || saved === 'sl') {
        setLangState(saved);
        document.documentElement.lang = saved;
      } else {
        document.documentElement.lang = 'en';
      }
    } catch {
      // ignore in environments without localStorage
    }
  }, []);

  const setLang = useCallback((newLang: Language) => {
    setLangState(newLang);
    try {
      localStorage.setItem('geo_open_ui_lang', newLang);
      document.documentElement.lang = newLang;
    } catch {
      // ignore
    }
  }, []);

  const t = useCallback(
    (path: string, params?: Record<string, string | number>): string => {
      const keys = path.split('.');
      let current: any = translations[lang];

      for (const k of keys) {
        if (current && typeof current === 'object' && k in current) {
          current = current[k];
        } else {
          let fallback: any = translations['en'];
          for (const fbKey of keys) {
            if (fallback && typeof fallback === 'object' && fbKey in fallback) {
              fallback = fallback[fbKey];
            } else {
              fallback = null;
              break;
            }
          }
          current = fallback ?? path;
          break;
        }
      }

      let res = typeof current === 'string' ? current : path;
      if (params) {
        Object.entries(params).forEach(([pKey, pVal]) => {
          res = res.replace(new RegExp(`\\{${pKey}\\}`, 'g'), String(pVal));
        });
      }
      return res;
    },
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useTranslation() {
  const context = useContext(LanguageContext);
  if (!context) {
    return {
      lang: 'en' as Language,
      setLang: () => {},
      t: (path: string, params?: Record<string, string | number>): string => {
        const keys = path.split('.');
        let current: any = translations['en'];
        for (const k of keys) {
          if (current && typeof current === 'object' && k in current) {
            current = current[k];
          } else {
            current = path;
            break;
          }
        }
        let res = typeof current === 'string' ? current : path;
        if (params) {
          Object.entries(params).forEach(([pKey, pVal]) => {
            res = res.replace(new RegExp(`\\{${pKey}\\}`, 'g'), String(pVal));
          });
        }
        return res;
      },
    };
  }
  return context;
}
