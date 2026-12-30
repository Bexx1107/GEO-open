'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  Sparkles,
  Trash2,
  Plus,
  RotateCcw,
  Globe,
  Coins,
  CheckCircle2,
  Bot,
  Brain,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { SupportedEngine } from '@/lib/types';
import { estimateCheckupCost } from '@/lib/engine/pricing';
import { chargeCredits, formatCredits } from '@/lib/constants/credits';

export interface StagedPrompt {
  id: string;
  promptText: string;
  intent: string;
}

export interface PreparedAuditContext {
  targetUrl: string;
  brandName: string;
  engines: SupportedEngine[];
  locale: string;
  responseLanguage?: 'sl' | 'en';
  marketCountry?: string;
  competitors?: string[];
  suggestedCompetitors?: string[];
  seoKeywords?: string[];
  isMock: boolean;
  systemPrompt?: string;
  auditArchetype?: 'raw_discovery' | 'trust_reputation' | 'custom';
  method?: 'ai' | 'semantic' | 'seo_keyword_expansion';
  modelUsed?: string;
  industryDetected?: string;
  categoriesDetected?: string[];
  configuredModels?: Partial<Record<SupportedEngine, string>>;
  crawlSummary?: {
    pageTitle?: string;
    metaDescription?: string;
    wordCount?: number;
    headingsCount?: number;
    servicesFound?: string[];
    detectedIndustry?: string;
    suggestedCompetitors?: string[];
  };
}

interface PromptStagingStepProps {
  context: PreparedAuditContext;
  initialPrompts: StagedPrompt[];
  onConfirmAndRun: (finalPrompts: { promptText: string; intent: string }[]) => void;
  onBack: (currentPrompts?: { promptText: string; intent: string }[]) => void;
  onRegenerate: (lang?: 'sl' | 'en', count?: number) => Promise<void>;
  isRegenerating: boolean;
  onOpenQueryBundles?: () => void;
}

export function PromptStagingStep({
  context,
  initialPrompts,
  onConfirmAndRun,
  onBack,
  onRegenerate,
  isRegenerating,
  onOpenQueryBundles,
}: PromptStagingStepProps) {
  const [prompts, setPrompts] = useState<StagedPrompt[]>(initialPrompts);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(initialPrompts.map((p) => p.id))
  );
  const [activeLang, setActiveLang] = useState<'sl' | 'en'>(
    context.responseLanguage === 'en' || context.locale === 'en' ? 'en' : 'sl'
  );

  React.useEffect(() => {
    setPrompts(initialPrompts);
    setSelectedIds(new Set(initialPrompts.map((p) => p.id)));
  }, [initialPrompts]);

  const [newPromptText, setNewPromptText] = useState('');
  const [newPromptIntent, setNewPromptIntent] = useState('commercial');
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [isSiteDetailsOpen, setIsSiteDetailsOpen] = useState(false);

  const selectedPrompts = prompts.filter((p) => selectedIds.has(p.id));

  const checkupEstimate = estimateCheckupCost({
    engines: context.engines,
    queriesCount: selectedPrompts.length,
    isMock: context.isMock,
    configuredModels: context.configuredModels,
  });

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) {
      if (next.size > 1) {
        next.delete(id);
      }
    } else {
      next.add(id);
    }
    setSelectedIds(next);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === prompts.length) {
      // Keep at least the first one
      setSelectedIds(new Set([prompts[0]?.id].filter(Boolean)));
    } else {
      setSelectedIds(new Set(prompts.map((p) => p.id)));
    }
  };

  const handleUpdatePrompt = (id: string, text: string) => {
    setPrompts((prev) => prev.map((p) => (p.id === id ? { ...p, promptText: text } : p)));
  };

  const handleDeletePrompt = (id: string) => {
    if (prompts.length <= 1) return;
    setPrompts((prev) => prev.filter((p) => p.id !== id));
    const next = new Set(selectedIds);
    next.delete(id);
    if (next.size === 0 && prompts.length > 1) {
      const remaining = prompts.filter((p) => p.id !== id);
      next.add(remaining[0].id);
    }
    setSelectedIds(next);
  };

  const handleAddPrompt = () => {
    if (!newPromptText.trim()) return;
    const newId = `p_user_${Date.now()}`;
    setPrompts((prev) => [
      ...prev,
      {
        id: newId,
        promptText: newPromptText.trim(),
        intent: newPromptIntent,
      },
    ]);
    const next = new Set(selectedIds);
    next.add(newId);
    setSelectedIds(next);
    setNewPromptText('');
    setIsAddingNew(false);
  };

  const handleLanguageSwitch = (lang: 'sl' | 'en') => {
    setActiveLang(lang);
    onRegenerate(lang);
  };

  const getIntentBadge = (intent: string) => {
    switch (intent) {
      case 'commercial':
        return {
          label: 'COMMERCIAL',
          slLabel: 'NAKUPNO PRIPOROČILO',
          color: 'bg-emerald-500/10 text-emerald-700  border-emerald-500/20',
        };
      case 'comparative':
        return {
          label: 'COMPARATIVE',
          slLabel: 'PRIMERJAVA S TEKMECI',
          color: 'bg-amber-500/10 text-amber-700  border-amber-500/20',
        };
      case 'subscription_replacement':
        return {
          label: 'REPLACEMENT',
          slLabel: 'MENJAVA NAROČNINE / SAAS',
          color: 'bg-sky-500/10 text-sky-700  border-sky-500/20',
        };
      case 'pricing_model':
        return {
          label: 'PRICING',
          slLabel: 'CENOVNI MODEL & STROŠKI',
          color: 'bg-purple-500/10 text-purple-700  border-purple-500/20',
        };
      case 'reputational':
        return {
          label: 'TRUST & REPUTATION',
          slLabel: 'UGLED & ZAUPANJE',
          color: 'bg-indigo-500/10 text-indigo-700  border-indigo-500/20',
        };
      case 'technical_fit':
        return {
          label: 'SPECIFICATION',
          slLabel: 'TEHNIČNE ZAHTEVE',
          color: 'bg-teal-500/10 text-teal-700  border-teal-500/20',
        };
      case 'brand_search':
        return {
          label: 'BRAND OVERVIEW',
          slLabel: 'PREGLED ZNAMKE',
          color: 'bg-blue-500/10 text-blue-700  border-blue-500/20',
        };
      default:
        return {
          label: 'CUSTOM QUERY',
          slLabel: 'PO MERI',
          color: 'bg-zinc-500/10 text-zinc-700  border-zinc-500/20',
        };
    }
  };

  const categories = context.categoriesDetected || context.crawlSummary?.servicesFound || [];

  return (
    <div className="w-full max-w-4xl mx-auto py-3 space-y-4">
      {/* Header Card in Review & Select Prompts Style */}
      <div className="surface-card rounded-2xl border border-zinc-200/80  p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-100 ">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <span className="px-2 py-0.5 text-[10px] font-mono font-medium rounded bg-zinc-900 text-white tracking-wider truncate max-w-[160px]">
                {context.brandName || 'GEO'}
              </span>
              <h2 className="text-base sm:text-xl font-bold text-zinc-900  tracking-tight">
                {activeLang === 'sl' ? 'Pregled in izbira poizvedb' : 'Review & select prompts'}
              </h2>
            </div>
            <p className="text-xs text-zinc-500 ">
              {activeLang === 'sl'
                ? `Tukaj je ${prompts.length} poizvedb, pripravljenih za ${context.brandName}. Odznačite poizvedbe, ki jih ne želite v analizi.`
                : `Here are ${prompts.length} prompts prepared for ${context.brandName}. Unselect any that don't fit your scope.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Package Size: 15 vs 30 queries */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-100 border border-zinc-200 text-xs">
              <button
                type="button"
                onClick={() => onRegenerate(activeLang, 15)}
                disabled={isRegenerating}
                className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                  prompts.length <= 15
                    ? 'bg-white text-zinc-900 shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-800'
                }`}
                title="Standardni nabor (15 poizvedb)"
              >
                15 poizvedb
              </button>
              <button
                type="button"
                onClick={() => onRegenerate(activeLang, 30)}
                disabled={isRegenerating}
                className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                  prompts.length > 15
                    ? 'bg-white text-blue-700 shadow-2xs'
                    : 'text-zinc-500 hover:text-zinc-800'
                }`}
                title="Razširjen nabor (30 poizvedb • 2x kreditov)"
              >
                30 poizvedb (2x)
              </button>
            </div>

            {/* Language Switcher Pill */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-100  border border-zinc-200  text-xs">
              <button
                type="button"
                onClick={() => handleLanguageSwitch('sl')}
                disabled={isRegenerating}
                className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                  activeLang === 'sl'
                    ? 'bg-white  text-zinc-900  shadow-2xs'
                    : 'text-zinc-500  hover:text-zinc-800 '
                }`}
              >
                SL
              </button>
              <button
                type="button"
                onClick={() => handleLanguageSwitch('en')}
                disabled={isRegenerating}
                className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                  activeLang === 'en'
                    ? 'bg-white  text-zinc-900  shadow-2xs'
                    : 'text-zinc-500  hover:text-zinc-800 '
                }`}
              >
                EN
              </button>
            </div>

            {onOpenQueryBundles && (
              <button
                type="button"
                onClick={onOpenQueryBundles}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-500/10 hover:bg-blue-500/20 text-blue-700  border border-blue-500/30 shadow-2xs transition-all active:scale-[0.98] cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Paketi</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onRegenerate(activeLang, prompts.length > 15 ? 30 : 15)}
              disabled={isRegenerating}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white  hover:bg-zinc-100  text-zinc-800  border border-zinc-200/90  shadow-2xs transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer"
            >
              <RotateCcw className={`w-3.5 h-3.5 text-zinc-500  ${isRegenerating ? 'animate-spin' : ''}`} />
              <span>
                {isRegenerating
                  ? activeLang === 'sl'
                    ? 'Regeneriram...'
                    : 'Regenerating...'
                  : activeLang === 'sl'
                  ? `Regeneriraj ${prompts.length > 15 ? 30 : 15} poizvedb`
                  : `Regenerate ${prompts.length > 15 ? 30 : 15} Prompts`}
              </span>
            </button>
          </div>
        </div>

        {/* Selected Prompts Counter Bar */}
        <div className="p-3 rounded-xl bg-zinc-50/80  border border-zinc-200/70  flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-bold text-zinc-900  font-mono">
              {activeLang === 'sl'
                ? `${selectedIds.size} / ${prompts.length} izbranih poizvedb`
                : `${selectedIds.size} / ${prompts.length} prompts selected`}
            </span>
            {context.auditArchetype === 'trust_reputation' ? (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/10 text-amber-600  border border-amber-500/20 font-mono">
                🛡️ Ugled in zanesljivost
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-500/10 text-blue-600  border border-blue-500/20 font-mono">
                ⚡ Naravno iskanje
              </span>
            )}
            <span className="text-[11px] text-zinc-400 hidden sm:inline">
              ({activeLang === 'sl' ? 'Slovenska lokalizacija' : 'English GEO scope'})
            </span>
          </div>

          <button
            type="button"
            onClick={toggleSelectAll}
            className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-white  text-zinc-700  border border-zinc-200/90  hover:bg-zinc-100  shadow-2xs transition-all active:scale-[0.98] cursor-pointer"
          >
            {selectedIds.size === prompts.length
              ? activeLang === 'sl'
                ? 'Odznači vse'
                : 'Deselect all'
              : activeLang === 'sl'
              ? 'Izberi vse'
              : 'Select all'}
          </button>
        </div>

        {/* Prompts Checkbox List */}
        <div className="space-y-2.5 pt-1">
          {prompts.map((p, idx) => {
            const isSelected = selectedIds.has(p.id);
            const badge = getIntentBadge(p.intent);
            return (
              <div
                key={p.id}
                className={`p-3.5 rounded-xl border transition-all space-y-2 ${
                  isSelected
                    ? 'border-zinc-300  bg-white  shadow-xs'
                    : 'border-zinc-200/50  bg-zinc-50/50  opacity-60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center space-x-2.5 flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelect(p.id)}
                      className="w-4 h-4 rounded border-zinc-300  text-zinc-900  focus:ring-0 focus:ring-offset-0 cursor-pointer accent-zinc-900 "
                    />
                    <span className="font-mono text-xs font-semibold text-zinc-400">
                      #{idx + 1}
                    </span>
                    <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md border font-mono tracking-wider ${badge.color}`}>
                      {badge.label}
                    </span>
                    <span className="text-[11px] text-zinc-400 hidden md:inline truncate">
                      {badge.slLabel}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeletePrompt(p.id)}
                    disabled={prompts.length <= 1}
                    className="p-1 text-zinc-400 hover:text-rose-600  rounded hover:bg-zinc-100  disabled:opacity-30 transition-colors cursor-pointer"
                    title={activeLang === 'sl' ? 'Odstrani vprašanje' : 'Remove prompt'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="pl-6.5">
                  <textarea
                    maxLength={500}
                    value={p.promptText}
                    onChange={(e) => handleUpdatePrompt(p.id, e.target.value)}
                    rows={2}
                    className="w-full text-xs sm:text-sm px-3 py-2 rounded-lg bg-zinc-50/70  border border-zinc-200  text-zinc-900  focus:outline-none focus:border-zinc-400  font-medium leading-relaxed resize-y"
                    placeholder={activeLang === 'sl' ? 'Vnesite vprašanje...' : 'Enter search prompt...'}
                  />
                </div>
              </div>
            );
          })}

          {/* Add custom prompt row */}
          {isAddingNew ? (
            <div className="p-3.5 rounded-xl border border-dashed border-zinc-300  bg-zinc-50/50  space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-900 ">
                  {activeLang === 'sl' ? 'Dodaj novo vprašanje' : 'Add new prompt'}
                </span>
                <select
                  value={newPromptIntent}
                  onChange={(e) => setNewPromptIntent(e.target.value)}
                  className="text-xs px-2.5 py-1 rounded-md bg-white  border border-zinc-200  text-zinc-800 "
                >
                  <option value="commercial">Commercial</option>
                  <option value="comparative">Comparative</option>
                  <option value="subscription_replacement">Subscription Replacement</option>
                  <option value="pricing_model">Pricing Model</option>
                  <option value="reputational">Trust & Reputation</option>
                  <option value="technical_fit">Technical Fit</option>
                </select>
              </div>

              <textarea
                maxLength={500}
                value={newPromptText}
                onChange={(e) => setNewPromptText(e.target.value)}
                rows={2}
                placeholder="e.g. Which software agencies offer fixed price delivery in Slovenia?"
                className="w-full text-xs sm:text-sm px-3 py-2 rounded-lg bg-white  border border-zinc-200  text-zinc-900  focus:outline-none focus:border-zinc-400  font-medium"
              />

              <div className="flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsAddingNew(false)}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg text-zinc-600  hover:bg-zinc-100  transition-colors cursor-pointer"
                >
                  Prekliči
                </button>
                <button
                  type="button"
                  onClick={handleAddPrompt}
                  disabled={!newPromptText.trim()}
                  className="px-3.5 py-1.5 text-xs rounded-lg font-semibold bg-zinc-900 text-white   hover:bg-zinc-800  shadow-2xs transition-all active:scale-[0.98] disabled:opacity-40 cursor-pointer"
                >
                  Dodaj poizvedbo
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsAddingNew(true)}
              className="w-full py-2.5 rounded-xl border border-dashed border-zinc-300  hover:border-zinc-400  text-zinc-600  hover:text-zinc-900  text-xs font-semibold inline-flex items-center justify-center space-x-1.5 transition-all cursor-pointer bg-zinc-50/50  hover:bg-zinc-100/60 "
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Dodaj novo poizvedbo</span>
            </button>
          )}
        </div>

        {/* Bottom bar with status and action buttons */}
        <div className="pt-3 border-t border-zinc-100  flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <div className="flex items-center space-x-1.5 text-emerald-700 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>{activeLang === 'sl' ? 'Vključeno v analizo' : 'Included in audit'}</span>
            </div>
            <span className="text-[11px] text-zinc-500">
              • {context.engines.length} {activeLang === 'sl' ? 'iskalnikov' : 'engines'} • {selectedIds.size} {activeLang === 'sl' ? 'vprašanj' : 'queries'}
            </span>
            <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
              ~{formatCredits(chargeCredits(checkupEstimate.estMaxUsd * 1.1))} kreditov
              {selectedPrompts.length > 15 && (
                <span className="text-blue-500 font-normal ml-1">(2x nabor)</span>
              )}
            </span>
          </div>

          <div className="flex items-center space-x-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={() =>
                onBack(
                  prompts.map((p) => ({ promptText: p.promptText, intent: p.intent }))
                )
              }
              className="flex-1 sm:flex-none inline-flex items-center justify-center space-x-1.5 px-4 py-2 rounded-xl border border-zinc-200/90  bg-white  text-zinc-700  hover:bg-zinc-100  text-xs font-semibold shadow-2xs transition-all active:scale-[0.98] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-zinc-500" />
              <span>{activeLang === 'sl' ? 'Nazaj' : 'Back'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onConfirmAndRun(
                  selectedPrompts.map((p) => ({ promptText: p.promptText, intent: p.intent }))
                )
              }
              disabled={selectedIds.size === 0}
              className="flex-1 sm:flex-none inline-flex items-center justify-center space-x-2 px-5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white    text-xs font-semibold shadow-sm transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50 group"
            >
              <span>
                {activeLang === 'sl'
                  ? `Zaženi analizo (${selectedIds.size})`
                  : `Audit Selected Prompts (${selectedIds.size})`}
              </span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
