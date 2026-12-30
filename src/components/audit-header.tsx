'use client';

import React, { useState, useRef, useEffect } from 'react';
import { History, Settings, Building2, ChevronDown, Plus, Check, BarChart3, Users, LogOut, Wallet } from 'lucide-react';
import { CompanyProfile } from '@/lib/types';
import { useTranslation } from '@/lib/i18n';
import { formatCredits, getUserCredits } from '@/lib/constants/credits';
import { GeoLogo } from './ui/geo-logo';

interface AuditHeaderProps {
  onOpenHistory: () => void;
  onOpenSettings: () => void;
  onOpenCompanyManager: () => void;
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
  auditCount: number;
  hasApiKeys: boolean;
  activeDomain?: string;
  companies?: CompanyProfile[];
  activeCompany?: CompanyProfile | null;
  onSelectCompany?: (company: CompanyProfile | null) => void;
  notifiedCompanyIds?: string[];
}

export function AuditHeader({
  onOpenHistory,
  onOpenSettings,
  onOpenCompanyManager,
  onOpenGa4Modal,
  onOpenAdminUsers,
  onLogout,
  currentUser,
  auditCount,
  hasApiKeys,
  activeDomain,
  companies = [],
  activeCompany,
  onSelectCompany,
  notifiedCompanyIds = [],
}: AuditHeaderProps) {
  const { t } = useTranslation();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header
      className="sticky top-0 z-40 w-full backdrop-blur-md"
      style={{
        background: 'rgba(244, 246, 250, 0.82)',
        borderBottom: '1px solid rgba(255, 255, 255, 0.6)',
        boxShadow: '0 2px 10px rgba(163, 177, 198, 0.18)',
      }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-13 flex items-center justify-between">
        {/* Brand & Company Switcher */}
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={() => {
              if (onSelectCompany) onSelectCompany(null);
            }}
            className="hover:opacity-85 transition-opacity cursor-pointer shrink-0"
            title="Pojdi na splošno začetno stran (Brez naročnika)"
          >
            <GeoLogo size={24} />
          </button>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => {
                if (onSelectCompany) onSelectCompany(null);
              }}
              className="font-bold text-zinc-950 text-sm tracking-tight hidden sm:inline hover:text-zinc-700 transition-colors cursor-pointer select-none"
              title="Pojdi na splošno začetno stran (Brez naročnika)"
            >
              Geoo
            </button>
            <span className="text-zinc-300  text-xs hidden sm:inline">/</span>

            {/* Company Selector Dropdown */}
            <div className="relative" ref={dropdownRef} data-tour="company-switcher">
              <button
                type="button"
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="clay-raised-sm clay-pressable inline-flex items-center space-x-1.5 px-2.5 py-1 text-xs font-medium cursor-pointer"
                style={{ color: 'var(--clay-ink-soft)' }}
                title={t('header.selectClient')}
              >
                <Building2 className="w-3.5 h-3.5" style={{ color: 'var(--clay-ink-muted)' }} />
                <span className="font-semibold max-w-[130px] sm:max-w-[180px] truncate">
                  {activeCompany ? activeCompany.name : t('header.generalMode')}
                </span>
                {notifiedCompanyIds && notifiedCompanyIds.length > 0 && (
                  <span className="relative flex h-2 w-2 ml-0.5 shrink-0" title={t('header.newScanReady')}>
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                  </span>
                )}
                <ChevronDown className="w-3 h-3 text-zinc-400 opacity-70" />
              </button>

              {dropdownOpen && (
                <div className="clay-raised absolute left-0 mt-2 w-60 z-50 p-1.5 space-y-0.5 text-xs animate-in fade-in zoom-in-95">
                  <div className="px-2 py-1 text-[10px] font-mono font-medium text-zinc-400 uppercase tracking-wider">
                    {t('header.clientWorkspace')}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (onSelectCompany) onSelectCompany(null);
                      setDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                      !activeCompany
                        ? 'bg-zinc-100  text-zinc-900  font-semibold'
                        : 'text-zinc-600  hover:bg-zinc-50 '
                    }`}
                  >
                    <div className="flex items-center space-x-1.5 truncate">
                      <span>🌐</span>
                      <span>{t('header.generalModeNoClient')}</span>
                    </div>
                    {!activeCompany && <Check className="w-3.5 h-3.5 text-emerald-500" />}
                  </button>

                  <div className="my-1 border-t border-zinc-100 " />

                  <div className="max-h-48 overflow-y-auto space-y-0.5">
                    {companies.map((c) => {
                      const isSelected = activeCompany?.id === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            if (onSelectCompany) onSelectCompany(c);
                            setDropdownOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-zinc-100  text-zinc-900  font-semibold'
                              : 'text-zinc-700  hover:bg-zinc-50 '
                          }`}
                        >
                          <div className="truncate pr-2">
                            <div className="flex items-center space-x-1.5 truncate">
                              <p className="truncate font-medium">{c.name}</p>
                              {c.isDefault && (
                                <span className="inline-flex items-center text-[9px] font-mono px-1 py-0.2 rounded bg-zinc-200/70  text-zinc-600  shrink-0">
                                  {t('common.example')}
                                </span>
                              )}
                              {notifiedCompanyIds?.includes(c.id) && (
                                <span className="inline-flex items-center text-[9px] font-bold px-1.5 py-0.2 rounded bg-rose-500 text-white shrink-0 animate-pulse">
                                  {t('common.newTag')}
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-zinc-400 font-mono truncate">{c.domain}</p>
                          </div>
                          {isSelected && <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  <div className="my-1 border-t border-zinc-100 " />

                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      onOpenCompanyManager();
                    }}
                    className="w-full flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg text-zinc-900  font-medium hover:bg-zinc-100  transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-zinc-500" />
                    <span>{t('header.manageClients')}</span>
                  </button>
                </div>
              )}
            </div>

            {activeDomain && !activeCompany && (
              <span className="text-xs font-mono font-medium text-zinc-700  bg-zinc-100  px-2 py-0.5 rounded-md border border-zinc-200  truncate max-w-xs">
                {activeDomain}
              </span>
            )}
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center space-x-1 sm:space-x-1.5">
          {/* User Credit Balance Pill */}
          {currentUser && (
            <div
              className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                currentUser.role === 'admin'
                  ? 'bg-rose-500/10 border-rose-500/20 text-rose-600 '
                  : currentUser.remainingUsd <= 0
                  ? 'bg-rose-500/15 border-rose-500/30 text-rose-500 animate-pulse'
                  : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 '
              }`}
              title={
                currentUser.role === 'admin'
                  ? 'Admin račun: Neomejen dostop do kreditov'
                  : 'Aktivni SaaS paket kreditov'
              }
            >
              <Wallet className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono font-bold">
                {currentUser.role === 'admin'
                  ? 'Admin'
                  : currentUser.remainingUsd <= 0
                  ? 'Limit dosežen'
                  : `${formatCredits(getUserCredits(currentUser as any).remaining)} kreditov`}
              </span>
              <span className="hidden sm:inline text-[10px] opacity-75">
                {currentUser.role === 'admin' ? 'Neomejeno' : 'paket'}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenHistory}
            aria-label={t('header.historyTitle') || 'Zgodovina analiz'}
            className="clay-pressable inline-flex items-center space-x-1.5 rounded-[var(--clay-radius-xs)] px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer hover:bg-white/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            style={{ color: 'var(--clay-ink-soft)' }}
            title={t('header.historyTitle')}
          >
            <History className="w-3.5 h-3.5" style={{ color: 'var(--clay-ink-muted)' }} />
            <span className="hidden sm:inline">{t('header.history')}</span>
            {auditCount > 0 && (
              <span
                className="ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] font-mono font-semibold"
                style={{ background: 'var(--clay-sunken)', color: 'var(--clay-ink-soft)' }}
              >
                {auditCount}
              </span>
            )}
          </button>

          {onOpenGa4Modal && (
            <button
              type="button"
              onClick={onOpenGa4Modal}
              aria-label={t('header.ga4TrackingTitle') || 'Google Analytics 4 sledenje'}
              className="inline-flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-orange-600  bg-orange-500/10 hover:bg-orange-500/15 transition-colors border border-orange-500/25 shadow-2xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
              title={t('header.ga4TrackingTitle')}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('header.ga4Tracking')}</span>
            </button>
          )}

          {/* Admin-only Settings button */}
          {currentUser?.role === 'admin' && (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label={t('header.settingsTitle') || 'Sistemske nastavitve'}
              className="clay-pressable relative inline-flex items-center space-x-1.5 rounded-[var(--clay-radius-xs)] px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer hover:bg-white/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              style={{ color: 'var(--clay-ink-soft)' }}
              title={t('header.settingsTitle')}
            >
              <Settings className="w-3.5 h-3.5" style={{ color: 'var(--clay-ink-muted)' }} />
              <span className="hidden sm:inline">{t('header.settings')}</span>
              {!hasApiKeys && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 ml-0.5" />
              )}
            </button>
          )}

          {/* Logout button */}
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              aria-label={t('header.logoutTitle') || 'Odjava iz aplikacije'}
              className="ml-1 rounded-[var(--clay-radius-xs)] p-1.5 transition-colors cursor-pointer hover:bg-rose-500/10 hover:text-rose-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              style={{ color: 'var(--clay-ink-muted)' }}
              title={t('header.logoutTitle')}
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}