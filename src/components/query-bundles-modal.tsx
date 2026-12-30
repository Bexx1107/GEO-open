'use client';

import React, { useState } from 'react';
import {
  X,
  Check,
  ShoppingCart,
  Briefcase,
  HeartPulse,
  Wrench,
  ShieldCheck,
  Layers,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { AGENCY_QUERY_BUNDLES, QueryBundle } from '@/lib/engine/query-bundles';
import { useTranslation } from '@/lib/i18n';

const BUNDLE_I18N: Record<string, { nameEn: string; descEn: string }> = {
  ecommerce: {
    nameEn: 'E-Commerce & Online Retail',
    descEn: '100% RAW organic queries measuring spontaneous AI engine recommendations for consumer electronics, home, and retail goods (15 queries).',
  },
  b2b_services: {
    nameEn: 'B2B & Professional Services',
    descEn: '100% RAW queries measuring non-branded recommendations for agencies, consulting, IT, and enterprise services (15 queries).',
  },
  healthcare_wellness: {
    nameEn: 'Healthcare, Clinics & Wellness',
    descEn: '100% RAW queries measuring organic recommendations for clinics, healthcare centers, wellness, and medical aesthetics (15 queries).',
  },
  local_trades: {
    nameEn: 'Local Services, Installation & Crafts',
    descEn: '100% RAW organic queries for contractors, installers, maintenance services, and local trade experts (15 queries).',
  },
  reputation_trust: {
    nameEn: 'Trust & Reputation (Due Diligence)',
    descEn: 'Branded safety audit discovering negative signals, complaints, risks, forum discussions, and consumer feedback (15 queries).',
  },
};

interface QueryBundlesModalProps {
  isOpen: boolean;
  onClose: () => void;
  brandName: string;
  location?: string;
  domain?: string;
  targetUrl?: string;
  responseLanguage?: 'sl' | 'en';
  onApplyBundle: (
    prompts: { promptText: string; intent: string }[],
    mode: 'replace' | 'append',
    archetypeType?: 'raw_discovery' | 'trust_reputation'
  ) => void;
  isCopilotOpen?: boolean;
}

export function QueryBundlesModal({
  isOpen,
  onClose,
  brandName,
  location = 'Sloveniji',
  domain,
  targetUrl,
  responseLanguage = 'sl',
  onApplyBundle,
  isCopilotOpen,
}: QueryBundlesModalProps) {
  const { lang: uiLang, t } = useTranslation();
  const [selectedBundleId, setSelectedBundleId] = useState<string>(AGENCY_QUERY_BUNDLES[0].id);
  const [isGeneratingBundle, setIsGeneratingBundle] = useState(false);
  const [bundleError, setBundleError] = useState<string | null>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentBrand = brandName.trim() || (uiLang === 'en' ? 'Your Brand' : 'Vaše podjetje');
  const selectedBundle = AGENCY_QUERY_BUNDLES.find((b) => b.id === selectedBundleId) || AGENCY_QUERY_BUNDLES[0];
  const resolvedUrl = (targetUrl || (domain ? `https://${domain}` : '')).trim();

  const applyWithAiForSite = async (mode: 'replace' | 'append') => {
    setBundleError(null);
    if (!resolvedUrl) {
      setBundleError('Najprej vnesite spletno stran podjetja, da AI pripravi vprašanja po meri.');
      return;
    }

    setIsGeneratingBundle(true);
    try {
      const res = await fetch('/api/prompts/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUrl: resolvedUrl.startsWith('http') ? resolvedUrl : `https://${resolvedUrl}`,
          brandName: currentBrand,
          location,
          locale: responseLanguage,
          responseLanguage,
          archetypeType: selectedBundle.archetypeType,
          customCategories: [selectedBundle.name],
          promptCount: 15,
        }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.message || errBody?.error || 'AI ni uspel sestaviti vprašanj.');
      }
      const data = await res.json();
      if (!Array.isArray(data.prompts) || data.prompts.length === 0 || data.method === 'semantic') {
        throw new Error('AI modelu ni uspelo sestaviti specifičnih vprašanj za to stran.');
      }
      onApplyBundle(
        data.prompts.map((p: any) => ({ promptText: p.promptText, intent: p.intent || 'commercial' })),
        mode,
        selectedBundle.archetypeType
      );
      onClose();
    } catch (err: any) {
      setBundleError(err?.message || 'Napaka pri AI pripravi paketa vprašanj.');
    } finally {
      setIsGeneratingBundle(false);
    }
  };

  const getBundleIcon = (icon: string) => {
    switch (icon) {
      case 'ShoppingCart':
        return <ShoppingCart className="w-4 h-4 text-emerald-500" />;
      case 'Briefcase':
        return <Briefcase className="w-4 h-4 text-blue-500" />;
      case 'HeartPulse':
        return <HeartPulse className="w-4 h-4 text-rose-500" />;
      case 'Wrench':
        return <Wrench className="w-4 h-4 text-amber-500" />;
      case 'ShieldCheck':
        return <ShieldCheck className="w-4 h-4 text-purple-500" />;
      default:
        return <Layers className="w-4 h-4 text-zinc-500" />;
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className={`fixed top-0 left-0 bottom-0 ${
        isCopilotOpen ? 'right-0 lg:right-[500px]' : 'right-0'
      } z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60  backdrop-blur-md overscroll-y-contain transition-[right] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] animate-in fade-in duration-200`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="surface-card bg-white  border border-zinc-200/80  rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100  bg-zinc-50/50 ">
          <div className="flex items-center space-x-2.5">
            <span className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600  border border-emerald-500/20">
              
            </span>
            <div>
              <h3 className="font-semibold text-zinc-900  text-sm tracking-tight">
                {t('queryBundles.title')}
              </h3>
              <p className="text-[11px] text-zinc-500 ">
                {t('queryBundles.subtitle')}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-zinc-700  rounded-lg hover:bg-zinc-100  transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Layout: Left Bundles List, Right Prompts Preview */}
        <div className="flex flex-col sm:flex-row flex-1 overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-zinc-200/80 ">
          {/* Left Column: Bundles Selection */}
          <div className="w-full sm:w-72 p-3 space-y-1.5 overflow-y-auto bg-zinc-50/40 ">
            <span className="text-[10px] font-mono font-medium text-zinc-400 uppercase tracking-wider px-2 block mb-1">
              {t('queryBundles.selectIndustry')}
            </span>

            {AGENCY_QUERY_BUNDLES.map((bundle) => {
              const isSelected = bundle.id === selectedBundleId;
              const bundleName = uiLang === 'en' && BUNDLE_I18N[bundle.id] ? BUNDLE_I18N[bundle.id].nameEn : bundle.name;
              const bundleDesc = uiLang === 'en' && BUNDLE_I18N[bundle.id] ? BUNDLE_I18N[bundle.id].descEn : bundle.description;

              return (
                <div
                  key={bundle.id}
                  onClick={() => setSelectedBundleId(bundle.id)}
                  className={`p-2.5 rounded-xl cursor-pointer transition-all border ${
                    isSelected
                      ? 'bg-white  border-zinc-300  shadow-xs'
                      : 'border-transparent hover:bg-zinc-100/70  text-zinc-600 '
                  }`}
                >
                  <div className="flex items-center space-x-2">
                    {getBundleIcon(bundle.icon)}
                    <span className="text-xs font-semibold text-zinc-900 ">
                      {bundleName}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500  mt-1 line-clamp-2 leading-relaxed">
                    {bundleDesc}
                  </p>
                  <span className="mt-1.5 inline-block text-[9px] font-mono px-1.5 py-0.2 rounded bg-zinc-100  text-zinc-500  border border-zinc-200/60 ">
                    {bundle.tag}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Right Column: Prompts Preview */}
          <div className="flex-1 p-5 flex flex-col justify-between overflow-y-auto space-y-4">
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-100 ">
                <div className="space-y-1 min-w-0 pr-2">
                  <h4 className="text-xs font-bold text-zinc-900 ">
                    {t('queryBundles.previewFor', { brand: currentBrand })}
                  </h4>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    {selectedBundle.archetypeType === 'raw_discovery'
                      ? t('queryBundles.rawDesc')
                      : t('queryBundles.trustDesc')}
                  </p>
                </div>

                <div className="flex items-center space-x-2 shrink-0 self-start sm:self-center">
                  {selectedBundle.archetypeType === 'raw_discovery' ? (
                    <span className="text-[10px] font-semibold px-2.5 py-1 rounded-md bg-emerald-500/10 text-emerald-600  border border-emerald-500/20 whitespace-nowrap">
                      {t('queryBundles.rawBadge')}
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold px-2.5 py-1 rounded-md bg-purple-500/10 text-purple-600  border border-purple-500/20 whitespace-nowrap">
                      {t('queryBundles.trustBadge')}
                    </span>
                  )}
                  <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-md bg-zinc-100  text-zinc-700  border border-zinc-200  whitespace-nowrap">
                    {t('queryBundles.questionsCount', { count: 15 })}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-zinc-200 bg-zinc-50/80 space-y-2 text-xs">
                <div className="flex items-center gap-2 font-semibold text-zinc-950">
                  
                  <span>AI pripravi 15 vprašanj neposredno za {resolvedUrl || currentBrand}</span>
                </div>
                <p className="text-[11px] text-zinc-700 leading-relaxed">
                  Vprašanja niso vnaprej napisana predloga — ob uporabi paketa AI prebere vašo spletno stran in ustvari 15 avtentičnih poizvedb z usmeritvijo <strong>{selectedBundle.name}</strong>.
                </p>
              </div>

              {bundleError && (
                <div className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-700">
                  {bundleError}
                </div>
              )}
            </div>

            {/* Bottom Actions */}
            <div className="pt-3 border-t border-zinc-100  flex items-center justify-between">
              <span className="text-[11px] text-zinc-400">
                {t('queryBundles.footerNote')}
              </span>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  disabled={isGeneratingBundle || !resolvedUrl}
                  onClick={() => applyWithAiForSite('append')}
                  className="px-3 py-1.5 text-xs font-medium text-zinc-700  hover:bg-zinc-100  rounded-lg border border-zinc-200  transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {t('queryBundles.appendToExisting')}
                </button>
                <button
                  type="button"
                  disabled={isGeneratingBundle || !resolvedUrl}
                  onClick={() => applyWithAiForSite('replace')}
                  className="inline-flex items-center space-x-1.5 px-4 py-1.5 rounded-lg bg-zinc-900 text-white   text-xs font-semibold hover:bg-zinc-800  shadow-xs transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isGeneratingBundle ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>{isGeneratingBundle ? 'AI pripravlja paket...' : t('queryBundles.useBundleReplace')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
