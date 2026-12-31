'use client';

import React from 'react';
import { KeyRound, Globe } from 'lucide-react';
import { useI18n, type Language } from '@/lib/i18n/context';

export interface SidebarFooterProps {
  collapsed: boolean;
  onOpenHistory?: () => void;
  onOpenSettings?: () => void;
  onOpenGa4Modal?: () => void;
  onOpenAdminUsers?: () => void;
  onLogout?: () => void;
  currentUser?: {
    name: string;
    role: 'admin' | 'member';
    inviteCode?: string;
    currentSpendUsd: number;
    spendLimitUsd: number;
    remainingUsd: number;
  } | null;
  auditCount?: number;
  hasApiKeys?: boolean;
  locale?: Language;
  onSetLocale?: (locale: Language) => void;
}

/**
 * Minimal local-mode sidebar footer — zero accounts, credits, or logout buttons.
 * Includes a compact EN / SL UI language toggle.
 */
export function SidebarFooter({
  collapsed,
  hasApiKeys,
  locale: localeProp,
  onSetLocale,
}: SidebarFooterProps) {
  const i18n = useI18n();
  const locale = localeProp ?? i18n.locale;
  const setLocale = onSetLocale ?? i18n.setLocale;
  const isSl = locale === 'sl';

  return (
    <div className="flex flex-col gap-1.5">
      {/* EN / SL Language Toggle */}
      {collapsed ? (
        <button
          type="button"
          onClick={() => setLocale(locale === 'en' ? 'sl' : 'en')}
          title={isSl ? 'Preklopi jezik na angleščino (EN)' : 'Switch UI language to Slovenian (SL)'}
          aria-label="Toggle language"
          className="flex items-center justify-center px-2 py-1.5 text-[10px] font-mono font-bold rounded-[var(--clay-radius-sm)] border border-[rgba(16,24,40,0.08)] bg-white hover:bg-zinc-50 text-zinc-700 transition-colors cursor-pointer"
        >
          {locale.toUpperCase()}
        </button>
      ) : (
        <div
          className="flex items-center justify-between px-2 py-1 rounded-[var(--clay-radius-sm)] border border-[rgba(16,24,40,0.07)] bg-white/80"
          role="group"
          aria-label="UI language"
        >
          <span className="flex items-center gap-1.5 text-[10.5px] font-medium text-zinc-500 pl-0.5">
            <Globe className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
            <span>{isSl ? 'Jezik' : 'Language'}</span>
          </span>
          <div className="inline-flex items-center rounded-md bg-zinc-100 p-0.5 border border-zinc-200/70">
            <button
              type="button"
              onClick={() => setLocale('en')}
              aria-pressed={locale === 'en'}
              className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded-[4px] transition-all cursor-pointer ${
                locale === 'en'
                  ? 'bg-white text-zinc-950 shadow-2xs'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLocale('sl')}
              aria-pressed={locale === 'sl'}
              className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded-[4px] transition-all cursor-pointer ${
                locale === 'sl'
                  ? 'bg-white text-zinc-950 shadow-2xs'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              SL
            </button>
          </div>
        </div>
      )}

      {/* Local BYOK badge */}
      <div
        title={
          hasApiKeys
            ? isSl
              ? 'Lokalni BYOK delovni prostor (API ključi nastavljeni)'
              : 'Local BYOK workspace (API keys configured)'
            : isSl
              ? 'Lokalni BYOK delovni prostor (dodajte API ključe v Nastavitvah)'
              : 'Local BYOK workspace (add API keys in Settings)'
        }
        className="flex items-center px-2.5 py-1.5 text-[11px] font-medium rounded-[var(--clay-radius-sm)] border border-[rgba(16,24,40,0.07)] bg-zinc-50/80 overflow-hidden text-zinc-600"
      >
        <span className="shrink-0 w-6 flex items-center justify-center">
          <KeyRound className={`h-3.5 w-3.5 shrink-0 ${hasApiKeys ? 'text-emerald-600' : 'text-zinc-500'}`} />
        </span>
        <span
          className={`flex-1 truncate text-left ml-2 font-mono text-[11px] font-semibold text-zinc-800 transition-opacity duration-150 ${
            collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          {hasApiKeys ? 'Local · BYOK' : 'Local · No keys'}
        </span>
      </div>
    </div>
  );
}
