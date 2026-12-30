'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Check,
  AlertCircle,
  AlertTriangle,
  Save,
  Coins,
  Building2,
  ShieldCheck,
  Sliders,
  Download,
  ExternalLink,
  Shield,
  Trash2,
  Globe,
  ArrowUpRight,
  CreditCard,
  Bot,
  Layers,
  Upload,
  Lock,
  Loader2,
} from 'lucide-react';
import { AppSettings } from '@/lib/db/store';
import { OverallSpendingAnalytics } from '@/lib/types';
import { CREDIT_PACKS, formatCredits, getUserCredits, usdToCredits } from '@/lib/constants/credits';
import { GEO_PLANS, type PlanId } from '@/lib/constants/plans';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  isCopilotOpen?: boolean;
  currentUser?: {
    id: string;
    name: string;
    email?: string;
    role: 'admin' | 'member';
    inviteCode?: string;
    currentSpendUsd: number;
    spendLimitUsd: number;
    remainingUsd: number;
    hasCompletedTour: boolean;
    stripeCustomerId?: string | null;
    stripeSubscriptionId?: string | null;
    subscriptionStatus?: string | null;
    hasActiveSubscription?: boolean;
    plan?: string;
  } | null;
  onOpenUpgradeModal?: () => void;
  totalAuditsCount?: number;
}

type TabType = 'spending' | 'agency' | 'preferences' | 'gdpr';

export function SettingsModal({
  isOpen,
  onClose,
  onSaved,
  isCopilotOpen,
  currentUser,
  onOpenUpgradeModal,
  totalAuditsCount,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<TabType>('spending');
  const [isExportingGdpr, setIsExportingGdpr] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const [logoFetching, setLogoFetching] = useState(false);
  const canEditBrand = Boolean(currentUser && (currentUser.role === 'admin' || currentUser.plan === 'agency'));
  const [gdprExportSuccess, setGdprExportSuccess] = useState(false);
  const [settings, setSettings] = useState<AppSettings>({
    agencyName: '',
    agencyLogoUrl: '',
    agencyWebsite: '',
    agencyTagline: '',
    agencyEmail: '',
    defaultLocale: 'sl',
  });

  const [loading, setLoading] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [openingPortal, setOpeningPortal] = useState(false);
  const [topupPackState, setTopupPackState] = useState<string | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  const handleOpenBillingPortal = async () => {
    setOpeningPortal(true);
    try {
      const res = await fetch('/api/settings', { method: 'POST' });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        if (onOpenUpgradeModal) onOpenUpgradeModal();
      }
    } catch {
      if (onOpenUpgradeModal) onOpenUpgradeModal();
    } finally {
      setOpeningPortal(false);
    }
  };

  // Spending analytics state
  const [spending, setSpending] = useState<OverallSpendingAnalytics | null>(null);

  const fetchSpending = async () => {
    try {
      const res = await fetch('/api/spending');
      const data = await res.json();
      setSpending(data);
    } catch {
      // ignore
    }
  };

  const handleExportGdpr = async () => {
    setIsExportingGdpr(true);
    try {
      const res = await fetch('/api/logs');
      if (!res.ok) throw new Error('export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `geoo-moj-izvoz-podatkov-gdpr-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setGdprExportSuccess(true);
      setTimeout(() => setGdprExportSuccess(false), 3000);
    } catch {
      setErrorMessage('Prišlo je do napake pri pripravi GDPR izvoza.');
    } finally {
      setIsExportingGdpr(false);
    }
  };

  const handleConfirmAccountDeletion = async () => {
    if (deleteConfirmationText.trim().toUpperCase() !== 'IZBRIŠI') {
      return;
    }

    setIsDeletingAccount(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: true }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'delete failed');
      }
      if (typeof window !== 'undefined') {
        localStorage.clear();
        sessionStorage.clear();
      }
      
    } catch (err: any) {
      setErrorMessage(err?.message || 'Napaka pri brisanju računa.');
      setIsDeletingAccount(false);
      setIsDeleteModalOpen(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchSettings();
      fetchSpending();
    }
  }, [isOpen]);

  const fetchSettings = async () => {
    try {
      const [sRes, bRes] = await Promise.all([
        fetch('/api/settings'),
        fetch('/api/branding', { cache: 'no-store' }),
      ]);
      const data = await sRes.json().catch(() => ({}));
      const bData = bRes.ok ? await bRes.json().catch(() => ({})) : {};
      const b = bData?.branding || {};
      if (data.settings || bData?.branding) {
        setSettings((prev) => ({
          ...prev,
          agencyName: b.agencyName ?? data.settings?.agencyName ?? '',
          agencyLogoUrl: b.agencyLogoUrl ?? data.settings?.agencyLogoUrl ?? '',
          agencyWebsite: b.agencyWebsite ?? data.settings?.agencyWebsite ?? '',
          agencyTagline: b.agencyTagline ?? data.settings?.agencyTagline ?? '',
          agencyEmail: b.agencyEmail ?? data.settings?.agencyEmail ?? '',
          defaultLocale: data.settings?.defaultLocale || 'sl',
        }));
      }
    } catch {
      // ignore
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage('');
    setSavedSuccess(false);

    try {
      if (activeTab === 'agency') {
        const res = await fetch('/api/branding', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            agencyName: settings.agencyName,
            agencyLogoUrl: settings.agencyLogoUrl,
            agencyWebsite: settings.agencyWebsite,
            agencyTagline: settings.agencyTagline,
            agencyEmail: settings.agencyEmail,
          }),
        });
        const d = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(d?.error || 'Shranjevanje ni uspelo');
      } else if (currentUser?.role === 'admin') {
        const res = await fetch('/api/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            defaultLocale: settings.defaultLocale,
          }),
        });
        if (!res.ok) throw new Error('Shranjevanje ni uspelo');
      } else {
        throw new Error('Za prilagoditev znamke izberite zavihek Znamka & Profil (paket Agencija).');
      }
      setSavedSuccess(true);
      onSaved();
      setTimeout(() => {
        setSavedSuccess(false);
        onClose();
      }, 700);
    } catch (err: any) {
      setErrorMessage(err.message || 'Napaka pri shranjevanju');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isDeleteModalOpen) {
          setIsDeleteModalOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, isDeleteModalOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className={`fixed top-0 left-0 bottom-0 ${
        isCopilotOpen ? 'right-0 lg:right-[500px]' : 'right-0'
      } z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md overscroll-y-contain transition-[right] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] animate-in fade-in duration-200`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-zinc-200 rounded-xl w-full max-w-xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-100 bg-zinc-50/50">
          <div className="flex items-center space-x-2">
            <Sliders className="w-4 h-4 text-zinc-600" />
            <h3 className="font-semibold text-zinc-900 text-sm tracking-tight">
              Nastavitve Računa &amp; Znamke
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-500 hover:text-zinc-900 p-1.5 rounded-lg hover:bg-zinc-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Master Admin Notice Banner (Only shown if currentUser is admin) */}
        {currentUser?.role === 'admin' && (
          <div className="mx-5 mt-3 px-3.5 py-2.5 rounded-lg bg-zinc-50 border border-zinc-200 flex items-center gap-2 text-xs text-zinc-700">
            <Shield className="w-4 h-4 text-zinc-900 shrink-0" />
            <span>
              Prijavljeni ste kot <strong className="text-zinc-950">Master Admin</strong>. Sistemske ključe, modele, AI sodnika in predloge promptov urejate v ločenem Admin portalu.
            </span>
          </div>
        )}

        {/* Clean Client Navigation Tabs */}
        <div className="flex items-center space-x-1 px-4 pt-3 pb-2 border-b border-zinc-100 bg-zinc-50/30 text-xs overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => {
              setActiveTab('spending');
              fetchSpending();
            }}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
              activeTab === 'spending'
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
            }`}
          >
            <Coins className="w-3.5 h-3.5" />
            <span>Kvote &amp; Krediti</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('agency')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
              activeTab === 'agency'
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Znamka &amp; Profil</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('preferences')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
              activeTab === 'preferences'
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Nastavitve Analiz</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('gdpr')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
              activeTab === 'gdpr'
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            <span>Zasebnost &amp; GDPR</span>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-5 space-y-4 overflow-y-auto flex-1">
          {errorMessage && (
            <div className="flex items-center space-x-2 p-3 text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-lg">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* TAB 1: SPENDING & QUOTA */}
          {activeTab === 'spending' && (() => {
            const totalAudits = totalAuditsCount ?? spending?.totalAuditsCount ?? 0;
            const userSpendUsd = currentUser?.currentSpendUsd ?? (totalAudits * 0.1);
            const userLimitUsd = currentUser?.spendLimitUsd ?? 2.50;
            const creditView = getUserCredits(currentUser as any);
            const limitCredits = creditView.monthly || usdToCredits(userLimitUsd);
            const spentCredits = creditView.used || usdToCredits(userSpendUsd);
            const bonusCredits = creditView.bonus;
            const remainingCredits = currentUser ? creditView.remaining : Math.max(0, limitCredits - spentCredits);
            const usagePct = Math.min(100, Math.round((spentCredits / Math.max(1, limitCredits)) * 100));
            const planKey = ((currentUser as any)?.plan || 'individual') as PlanId;
            const planName = GEO_PLANS[planKey]?.name || 'Paket';
            const [topupPack, setTopupPack] = [topupPackState, setTopupPackState];
            const startTopup = async (packId: string) => {
              setTopupPack(packId);
              try {
                const res = await fetch('/api/settings', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ packId }),
                });
                const data = await res.json();
                if (data.url) {
                  window.location.href = data.url;
                  return;
                }
                setErrorMessage(data.error || 'Dokup kreditov trenutno ni mogoč.');
              } catch {
                setErrorMessage('Napaka pri povezavi s plačilnim sistemom.');
              }
              setTopupPack(null);
            };

            return (
              <div className="space-y-4">
                {/* Plan & Quota Card */}
                <div className="p-4 bg-zinc-50 border border-zinc-200/90 rounded-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-xl bg-emerald-500/20 flex items-center justify-center text-emerald-600 font-bold">
                        <Coins className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center space-x-2">
                          <h4 className="font-bold text-xs text-zinc-950">
                            {currentUser?.role === 'admin' ? 'Skrbniški / Agencijski Paket' : planName}
                          </h4>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded font-semibold bg-emerald-100 text-emerald-800">
                            AKTIVNO
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-500">
                          Mesečni krediti se obnovijo ob obnovi naročnine • dokupljenih {formatCredits(bonusCredits)} kreditov
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] font-mono uppercase text-zinc-400 font-semibold block">
                        Preostali Krediti
                      </span>
                      <span className="font-mono font-black text-xl text-zinc-900">
                        {formatCredits(remainingCredits)} <span className="text-xs font-normal text-zinc-400">/ {formatCredits(limitCredits + bonusCredits)}</span>
                      </span>
                    </div>
                  </div>

                  {/* Visual Credit Quota Progress Bar */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px] text-zinc-500">
                      <span>Izkoriščenost paketa</span>
                      <span className="font-mono font-medium text-zinc-700">{usagePct}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-zinc-200/70 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-500 rounded-full ${
                          usagePct > 85 ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${usagePct}%` }}
                      />
                    </div>
                  </div>

                  {/* Action / Upgrade Button */}
                  <div className="flex items-center justify-between pt-2 border-t border-emerald-500/15">
                    <span className="text-[11px] text-zinc-500">
                      {remainingCredits <= 150 ? 'Krediti so pri koncu — dokupite jih spodaj.' : 'Ročne analize in opcijski 3-dnevni monitoring črpajo iz istega bazena kreditov.'}
                    </span>
                    <div className="flex items-center gap-2 flex-wrap justify-end">
                      {currentUser?.role === 'admin' ? (
                        <div className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 text-zinc-600 text-xs font-medium">
                          <span>Skrbniški račun (brez omejitev)</span>
                        </div>
                      ) : (
                        <>
                          {currentUser?.stripeCustomerId && (
                            <button
                              type="button"
                              onClick={handleOpenBillingPortal}
                              disabled={openingPortal}
                              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition-colors cursor-pointer"
                              title="Upravljaj naročnino, zamenjaj kartico ali prenesi račune"
                            >
                              <CreditCard className="w-3.5 h-3.5 text-zinc-400" />
                              <span>{openingPortal ? 'Nalaganje...' : 'Upravljaj naročnino'}</span>
                            </button>
                          )}
                          {onOpenUpgradeModal && (
                            <button
                              type="button"
                              onClick={onOpenUpgradeModal}
                              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium transition-colors cursor-pointer"
                            >
                              <ArrowUpRight className="w-3.5 h-3.5" />
                              <span>Nadgradi paket</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {currentUser?.role !== 'admin' && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-emerald-500/15">
                      <span className="text-[11px] text-zinc-500">Dokup kreditov (veljajo 12 mesecev):</span>
                      {CREDIT_PACKS.map((pack) => (
                        <button
                          key={pack.id}
                          type="button"
                          disabled={topupPack !== null}
                          onClick={() => startTopup(pack.id)}
                          className="inline-flex items-center px-3 py-1.5 rounded-lg bg-white border border-zinc-300 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {topupPack === pack.id ? 'Odpiram…' : `${pack.label} · ${pack.priceEur} €`}
                        </button>
                      ))}
                    </div>
                  )}
                </div>


                {/* Search Engines Status Card */}
                <div className="p-4 bg-zinc-50/70 border border-zinc-200/80 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-zinc-900">Vključeni AI iskalniki v vašem paketu</h4>
                    <span className="text-[10px] text-zinc-400 font-mono">Polna pokritost trga</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="p-2.5 rounded-lg bg-white border border-zinc-200/60 shadow-2xs">
                      <div className="flex items-center space-x-1.5 mb-1">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        <span className="font-semibold text-zinc-800">OpenAI</span>
                      </div>
                      <span className="text-[10px] text-zinc-500 block">SearchGPT &amp; ChatGPT</span>
                      <span className="font-mono font-bold text-emerald-600 text-[11px] mt-1 block">Aktivno</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white border border-zinc-200/60 shadow-2xs">
                      <div className="flex items-center space-x-1.5 mb-1">
                        <span className="w-2 h-2 rounded-full bg-teal-500" />
                        <span className="font-semibold text-zinc-800">Perplexity</span>
                      </div>
                      <span className="text-[10px] text-zinc-500 block">Sonar Web Search</span>
                      <span className="font-mono font-bold text-teal-600 text-[11px] mt-1 block">Aktivno</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white border border-zinc-200/60 shadow-2xs">
                      <div className="flex items-center space-x-1.5 mb-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-zinc-950" />
                        <span className="font-semibold text-zinc-800">Google Gemini</span>
                      </div>
                      <span className="text-[10px] text-zinc-500 block">AI Overviews &amp; Grounding</span>
                      <span className="font-mono font-bold text-blue-600 text-[11px] mt-1 block">Aktivno</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white border border-zinc-200/60 shadow-2xs">
                      <div className="flex items-center space-x-1.5 mb-1">
                        <span className="w-2 h-2 rounded-full bg-purple-500" />
                        <span className="font-semibold text-zinc-800">Claude</span>
                      </div>
                      <span className="text-[10px] text-zinc-500 block">Anthropic Sonnet</span>
                      <span className="font-mono font-bold text-purple-600 text-[11px] mt-1 block">Aktivno</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* TAB 2: BRAND & AGENCY */}
          {activeTab === 'agency' && (
            <div className="space-y-4">
              <div className="p-3.5 bg-zinc-50 border border-zinc-200/90 rounded-xl space-y-1">
                <div className="flex items-center space-x-2">
                  <Building2 className="w-4 h-4 text-blue-500" />
                  <span className="text-xs font-bold text-zinc-900">Profil Znamke &amp; Poročila</span>
                </div>
                <p className="text-[11px] text-zinc-600 leading-relaxed">
                  Prilagodite podatke o vaši blagovni znamki in agenciji za vsa izvožena PDF/HTML poročila za stranke.
                </p>
              </div>

              {!canEditBrand ? (
                <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 flex flex-col gap-3">
                  <div className="flex items-start gap-2.5 text-xs text-zinc-600">
                    <Lock className="w-4 h-4 text-zinc-500 shrink-0 mt-0.5" />
                    <span>
                      Configure white-label branding in the Settings tab.
                    </span>
                  </div>
                  <a
                    href="#"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 w-fit"
                  >
                    <span>Nadgradi na Agencijo</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              ) : (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 flex flex-wrap items-center gap-3">
                  <div className="w-12 h-12 rounded-lg bg-white border border-zinc-200 flex items-center justify-center overflow-hidden p-1 shrink-0">
                    {settings.agencyLogoUrl ? (
                      <img src={settings.agencyLogoUrl} alt="Logo" className="max-w-full max-h-full object-contain" />
                    ) : (
                      <Building2 className="w-5 h-5 text-zinc-300" />
                    )}
                  </div>
                  <div className="flex-1 min-w-[180px] flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs font-medium text-zinc-800 hover:bg-zinc-100 cursor-pointer">
                      {logoUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5 text-indigo-600" />}
                      <span>{logoUploading ? 'Obdelujem…' : 'Naloži logotip'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="hidden"
                        disabled={logoUploading}
                        onChange={async (ev) => {
                          const f = ev.target.files?.[0];
                          ev.target.value = '';
                          if (!f) return;
                          setLogoUploading(true);
                          setErrorMessage('');
                          try {
                            const fd = new FormData();
                            fd.append('file', f);
                            const r = await fetch('/api/branding/logo', { method: 'POST', body: fd });
                            const d = await r.json().catch(() => ({}));
                            if (!r.ok || !d?.logoDataUrl) throw new Error(d?.error || 'Nalaganje ni uspelo.');
                            setSettings((p) => ({ ...p, agencyLogoUrl: d.logoDataUrl }));
                          } catch (err: any) {
                            setErrorMessage(err?.message || 'Napaka pri nalaganju.');
                          } finally {
                            setLogoUploading(false);
                          }
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      disabled={logoFetching || !settings.agencyWebsite}
                      onClick={async () => {
                        if (!settings.agencyWebsite) return;
                        setLogoFetching(true);
                        setErrorMessage('');
                        try {
                          const r = await fetch('/api/branding/logo', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ mode: 'favicon', website: settings.agencyWebsite }),
                          });
                          const d = await r.json().catch(() => ({}));
                          if (!r.ok || !d?.logoDataUrl) throw new Error(d?.error || 'Uvoz ni uspel.');
                          setSettings((p) => ({ ...p, agencyLogoUrl: d.logoDataUrl }));
                        } catch (err: any) {
                          setErrorMessage(err?.message || 'Uvoz s strani ni uspel.');
                        } finally {
                          setLogoFetching(false);
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs font-medium text-zinc-800 hover:bg-zinc-100 disabled:opacity-50 cursor-pointer"
                    >
                      <Globe className="w-3.5 h-3.5 text-blue-600" />
                      <span>{logoFetching ? 'Uvažam…' : 'Potegni s strani'}</span>
                    </button>
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Naziv podjetja ali agencije (Brand / Agency Name)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={settings.agencyName || ''}
                    onChange={(e) => setSettings({ ...settings, agencyName: e.target.value })}
                    placeholder="npr. Moje Podjetje d.o.o."
                    className="w-full px-3 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-zinc-400 text-zinc-900"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Slogan ali opis dejavnosti (Tagline)
                  </label>
                  <input
                    type="text"
                    maxLength={150}
                    value={settings.agencyTagline || ''}
                    onChange={(e) => setSettings({ ...settings, agencyTagline: e.target.value })}
                    placeholder="npr. Vodilni ponudnik pohištva v regiji"
                    className="w-full px-3 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-zinc-400 text-zinc-900"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-zinc-700">
                      Uradna spletna stran
                    </label>
                    <input
                      type="text"
                      maxLength={150}
                      value={settings.agencyWebsite || ''}
                      onChange={(e) => setSettings({ ...settings, agencyWebsite: e.target.value })}
                      placeholder="https://podjetje.si"
                      className="w-full px-3 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-zinc-400 text-zinc-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-zinc-700">
                      Kontaktni e-poštni naslov
                    </label>
                    <input
                      type="email"
                      maxLength={120}
                      value={settings.agencyEmail || ''}
                      onChange={(e) => setSettings({ ...settings, agencyEmail: e.target.value })}
                      placeholder="kontakt@podjetje.si"
                      className="w-full px-3 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-zinc-400 text-zinc-900"
                    />
                  </div>
                </div>

                {/* Live Report Header Preview */}
                <div className="p-3 bg-zinc-100/70 border border-zinc-200/80 rounded-xl space-y-1.5">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-500 block">
                    Predogled glave poročila:
                  </span>
                  <div className="p-3 bg-white border border-zinc-200/60 rounded-lg flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-zinc-900">
                        {settings.agencyName || 'Vaše Podjetje d.o.o.'}
                      </span>
                      <p className="text-[10px] text-zinc-500">
                        {settings.agencyTagline || 'Optimizacija vidnosti v generativnih AI iskalnikih'}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-100 text-zinc-800 border border-zinc-200 font-semibold">
                      VERIFICIRANO
                    </span>
                  </div>
                </div>
              </div>
              )}
            </div>
          )}

          {/* TAB 3: SCAN PREFERENCES */}
          {activeTab === 'preferences' && (
            <div className="space-y-4">
              <div className="p-3.5 bg-zinc-50/70 border border-zinc-200 rounded-xl space-y-1">
                <div className="flex items-center space-x-2">
                  <Globe className="w-4 h-4 text-zinc-700" />
                  <span className="text-xs font-bold text-zinc-900">Privzete Nastavitve Analiz</span>
                </div>
                <p className="text-[11px] text-zinc-600 leading-relaxed">
                  Določite primarni geografski trg in jezikovni prostor za izvajanje GEO diagnostike.
                </p>
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-700">
                    Privzeti geografski trg &amp; jezik poizvedb
                  </label>
                  <select
                    value={settings.defaultLocale || 'sl'}
                    onChange={(e) => setSettings({ ...settings, defaultLocale: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-zinc-400 text-zinc-900"
                  >
                    <option value="sl">🇸🇮 Slovenščina (Slovenski trg / Google SI / Perplexity SI)</option>
                    <option value="en">🌍 Angleščina (Globalni trg / ZDA / Velika Britanija)</option>
                    <option value="de">🇩🇪 Nemščina (DACH regija / Nemčija, Avstrija, Švica)</option>
                  </select>
                </div>

                <div className="p-3.5 bg-zinc-50 border border-zinc-200/80 rounded-xl space-y-2">
                  <h4 className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                    <Bot className="w-3.5 h-3.5 text-zinc-600" /> Samodejno upravljana AI infrastruktura
                  </h4>
                  <p className="text-[11px] text-zinc-600 leading-relaxed">
                    Aplikacija avtomatsko upravlja zanesljivost poizvedb, rotacijo proxyjev za zaobid zaščit ter napredno točkovanje sentimenta. Kot naročnik prejmete standardizirane, objektivne rezultate brez zapletenega tehničnega nastavljanja.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: GDPR & PRIVACY */}
          {activeTab === 'gdpr' && (
            <div className="space-y-4">
              <div className="p-3.5 bg-zinc-50 border border-zinc-200/90 rounded-xl space-y-1">
                <div className="flex items-center space-x-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span className="text-xs font-bold text-zinc-900">Zasebnost &amp; Varstvo Podatkov (GDPR)</span>
                </div>
                <p className="text-[11px] text-zinc-600 leading-relaxed">
                  GEOO deluje v skladu z Uredbo (EU) 2016/679 (GDPR). Vsi vaši podatki o podjetju in rezultatih analiz se obdelujejo varno in transparentno.
                </p>
              </div>

              <div className="space-y-3">
                {/* Export Data Button */}
                <div className="p-3.5 bg-zinc-50 border border-zinc-200/80 rounded-xl flex items-center justify-between">
                  <div>
                    <h5 className="text-xs font-semibold text-zinc-900">Prenos osebnih in analitičnih podatkov</h5>
                    <p className="text-[11px] text-zinc-500">
                      Pravica do vpogleda in prenosljivosti podatkov (15. in 20. člen GDPR) v strojno berljivem formatu JSON.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportGdpr}
                    disabled={isExportingGdpr}
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium transition-colors shrink-0 ml-3 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{gdprExportSuccess ? 'Preneseno!' : 'Prenesi JSON'}</span>
                  </button>
                </div>

                {/* Right to be Forgotten / Delete Account */}
                {currentUser?.role === 'admin' ? (
                  <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-center justify-between">
                    <div>
                      <div className="flex items-center space-x-1.5">
                        <Shield className="w-4 h-4 text-amber-600" />
                        <h5 className="text-xs font-semibold text-amber-900">Skrbniški račun (Admin)</h5>
                      </div>
                      <p className="text-[11px] text-amber-800/90 mt-0.5">
                        Skrbniški račun je zaščiten pred samodejnim izbrisom za varnost delovanja sistema.
                      </p>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/20 text-amber-700 font-bold shrink-0">
                      ZAŠČITENO
                    </span>
                  </div>
                ) : (
                  <div className="p-3.5 bg-rose-50/60 border border-rose-200/80 rounded-xl flex items-center justify-between">
                    <div>
                      <h5 className="text-xs font-semibold text-rose-900">Izbris računa in vseh podatkov (17. člen GDPR)</h5>
                      <p className="text-[11px] text-rose-700/90 mt-0.5">
                        Trajno in nepovratno izbrišite svoj račun, e-poštni naslov, profile vseh podjetij in zgodovino analiz.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteConfirmationText('');
                        setIsDeleteModalOpen(true);
                      }}
                      className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shrink-0 ml-3 cursor-pointer shadow-xs active:scale-95"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Trajno izbriši račun</span>
                    </button>
                  </div>
                )}

                {/* Subprocessors list */}
                <div className="pt-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-500">
                      Pooblaščeni podobdelovalci podatkov (GDPR):
                    </span>
                    <span className="text-[10px] text-zinc-400 font-mono">
                      EU skladnost
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                    <div className="p-2 rounded bg-zinc-50 border border-zinc-200/60">
                      <span className="font-semibold text-zinc-800 block">netcup GmbH</span>
                      <span className="text-zinc-500 text-[10px]">Lokacija: EU (Avstrija) • Gostovanje & Baza</span>
                    </div>
                    <div className="p-2 rounded bg-zinc-50 border border-zinc-200/60">
                      <span className="font-semibold text-zinc-800 block">OpenAI Ireland Ltd.</span>
                      <span className="text-zinc-500 text-[10px]">Lokacija: EU (Irska) • ChatGPT Search</span>
                    </div>
                    <div className="p-2 rounded bg-zinc-50 border border-zinc-200/60">
                      <span className="font-semibold text-zinc-800 block">Google Ireland Ltd.</span>
                      <span className="text-zinc-500 text-[10px]">Lokacija: EU (Irska) • Gemini AI</span>
                    </div>
                    <div className="p-2 rounded bg-zinc-50 border border-zinc-200/60">
                      <span className="font-semibold text-zinc-800 block">Perplexity AI, Inc.</span>
                      <span className="text-zinc-500 text-[10px]">Lokacija: ZDA/EU • Sonar Iskalnik</span>
                    </div>
                    <div className="p-2 rounded bg-zinc-50 border border-zinc-200/60">
                      <span className="font-semibold text-zinc-800 block">Stripe Payments Europe</span>
                      <span className="text-zinc-500 text-[10px]">Lokacija: EU (Irska) • Plačilni Sistem</span>
                    </div>
                    <div className="p-2 rounded bg-zinc-50 border border-zinc-200/60">
                      <span className="font-semibold text-zinc-800 block">Brevo (Sendinblue SAS)</span>
                      <span className="text-zinc-500 text-[10px]">Lokacija: EU (Francija) • Prijavna E-pošta</span>
                    </div>
                  </div>
                  <p className="text-[10px] text-zinc-400 mt-2 leading-relaxed">
                    Opomba: AI ponudnikom se posredujejo izključno javne iskalne poizvedbe in naslovi spletnih strani za namen GEO meritev. Osebni podatki uporabnikov se AI modelom nikoli ne posredujejo. API klici se ne uporabljajo za učenje modelov.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Footer Controls */}
          <div className="flex items-center justify-between pt-3 border-t border-zinc-100">
            <span className="text-[11px] text-zinc-400">
              Nastavitve profila in znamke se shranijo v vaš delovni prostor.
            </span>
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 text-xs text-zinc-600 hover:text-zinc-900 rounded-lg hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                Prekliči
              </button>
              <button
                type="submit"
                disabled={loading || (activeTab === 'agency' && !canEditBrand)}
                className="inline-flex items-center space-x-1.5 px-4 py-2 bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-medium rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
              >
                {savedSuccess ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Shranjeno!</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Shrani nastavitve</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {/* Custom Confirmation Modal for GDPR Account Deletion */}
        {isDeleteModalOpen && (
          <div
            role="alertdialog"
            aria-modal="true"
            onClick={() => setIsDeleteModalOpen(false)}
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overscroll-y-contain animate-in fade-in duration-150"
          >
            <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-2xl border border-rose-200 shadow-2xl p-6 space-y-4">
              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-zinc-900">Trajen izbris računa?</h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Pravica do izbrisa podatkov (17. člen GDPR)
                  </p>
                </div>
              </div>

              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl space-y-2 text-xs text-rose-950">
                <p className="font-semibold text-rose-900">
                  To dejanje je takojšnje, nepovratno in ga ni mogoče preklicati:
                </p>
                <ul className="list-disc pl-4 space-y-1 text-[11px] text-rose-900/90">
                  <li>Izbrisan bo vaš uporabniški račun in e-poštni naslov ({currentUser?.email || 'vaš račun'})</li>
                  <li>Izbrisani bodo vsi profili vaših podjetij in domen</li>
                  <li>Izbrisane bodo vse pretekle analize, poročila in meritve</li>
                  <li>Izbrisana bo vsa zgodovina porabe in neporabljeni krediti</li>
                </ul>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 block">
                  Za potrditev vpišite besedo <span className="font-mono text-rose-600 font-bold select-all">IZBRIŠI</span>:
                </label>
                <input
                  type="text"
                  maxLength={20}
                  value={deleteConfirmationText}
                  onChange={(e) => setDeleteConfirmationText(e.target.value)}
                  placeholder="IZBRIŠI"
                  className="w-full px-3 py-2 text-xs bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500 font-mono tracking-wider text-zinc-900"
                  autoFocus
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  disabled={isDeletingAccount}
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="px-3.5 py-2 text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 rounded-xl transition-colors cursor-pointer"
                >
                  Prekliči
                </button>
                <button
                  type="button"
                  disabled={deleteConfirmationText.trim().toUpperCase() !== 'IZBRIŠI' || isDeletingAccount}
                  onClick={handleConfirmAccountDeletion}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed rounded-xl transition-all cursor-pointer shadow-sm active:scale-95"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isDeletingAccount ? 'Brisanje računa...' : 'Da, trajno uniči moj račun'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}