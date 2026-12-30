'use client';

import React, { useEffect, useState } from 'react';
import {
  KeyRound,
  Cpu,
  History,
  BarChart3,
  Shield,
  Save,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Globe,
} from 'lucide-react';
import { ClayCard } from '@/components/clay';
import { WhiteLabelCard } from '@/components/agency/white-label-card';
import { AgencySettings } from '@/lib/types';

interface LocalSettingsPanelProps {
  currentUser?: any;
  agencySettings?: AgencySettings;
  auditCount: number;
  onOpenHistory?: () => void;
  onOpenGa4Modal?: () => void;
  onBrandingSaved?: (settings: any) => void;
  onSettingsSaved?: () => void;
}

interface SettingsFormState {
  openaiApiKey: string;
  openaiModel: string;
  anthropicApiKey: string;
  anthropicModel: string;
  geminiApiKey: string;
  geminiModel: string;
  perplexityApiKey: string;
  perplexityModel: string;
  dataForSeoApiKey: string;
  useDataForSeo: boolean;
  serpApiKey: string;
  scrapingApiKey: string;
  scrapingProvider: 'builtin' | 'firecrawl';
  ollamaBaseUrl: string;
  ollamaModel: string;
  defaultLocale: 'en' | 'sl';
  judgeEngine: 'auto' | 'openai' | 'gemini' | 'claude' | 'ollama';
  judgeModel: string;
  promptGeneratorEngine: 'auto' | 'gemini' | 'openai' | 'claude' | 'ollama';
  promptGeneratorModel: string;
  customSystemPrompt: string;
  judgeSystemPrompt: string;
}

interface KeyFlags {
  hasOpenaiApiKey?: boolean;
  hasAnthropicApiKey?: boolean;
  hasGeminiApiKey?: boolean;
  hasPerplexityApiKey?: boolean;
  hasDataForSeoApiKey?: boolean;
  hasSerpApiKey?: boolean;
  hasScrapingApiKey?: boolean;
}

const EMPTY_FORM: SettingsFormState = {
  openaiApiKey: '',
  openaiModel: '',
  anthropicApiKey: '',
  anthropicModel: '',
  geminiApiKey: '',
  geminiModel: '',
  perplexityApiKey: '',
  perplexityModel: '',
  dataForSeoApiKey: '',
  useDataForSeo: false,
  serpApiKey: '',
  scrapingApiKey: '',
  scrapingProvider: 'builtin',
  ollamaBaseUrl: 'http://localhost:11434',
  ollamaModel: '',
  defaultLocale: 'en',
  judgeEngine: 'auto',
  judgeModel: '',
  promptGeneratorEngine: 'auto',
  promptGeneratorModel: '',
  customSystemPrompt: '',
  judgeSystemPrompt: '',
};

const VALID_JUDGE = new Set(['auto', 'openai', 'gemini', 'claude', 'ollama']);
const VALID_PROMPT_GEN = new Set(['auto', 'gemini', 'openai', 'claude', 'ollama']);

export function LocalSettingsPanel({
  currentUser,
  agencySettings,
  auditCount,
  onOpenHistory,
  onOpenGa4Modal,
  onBrandingSaved,
  onSettingsSaved,
}: LocalSettingsPanelProps) {
  const [form, setForm] = useState<SettingsFormState>(EMPTY_FORM);
  const [flags, setFlags] = useState<KeyFlags>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [visibleKeys, setVisibleKeys] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/settings', { cache: 'no-store' });
        const data = await res.json();
        if (!active || !data.settings) return;
        const s = data.settings;
        setForm({
          openaiApiKey: s.openaiApiKey || '',
          openaiModel: s.openaiModel || '',
          anthropicApiKey: s.anthropicApiKey || '',
          anthropicModel: s.anthropicModel || '',
          geminiApiKey: s.geminiApiKey || '',
          geminiModel: s.geminiModel || '',
          perplexityApiKey: s.perplexityApiKey || '',
          perplexityModel: s.perplexityModel || '',
          dataForSeoApiKey: s.dataForSeoApiKey || '',
          useDataForSeo: s.useDataForSeo !== false,
          serpApiKey: s.serpApiKey || '',
          scrapingApiKey: s.scrapingApiKey || '',
          scrapingProvider: s.scrapingProvider === 'firecrawl' ? 'firecrawl' : 'builtin',
          ollamaBaseUrl: s.ollamaBaseUrl || 'http://localhost:11434',
          ollamaModel: s.ollamaModel || '',
          defaultLocale: s.defaultLocale === 'sl' ? 'sl' : 'en',
          judgeEngine: (VALID_JUDGE.has(s.judgeEngine) ? s.judgeEngine : 'auto') as SettingsFormState['judgeEngine'],
          judgeModel: s.judgeModel || '',
          promptGeneratorEngine: (VALID_PROMPT_GEN.has(s.promptGeneratorEngine) ? s.promptGeneratorEngine : 'auto') as SettingsFormState['promptGeneratorEngine'],
          promptGeneratorModel: s.promptGeneratorModel || '',
          customSystemPrompt: s.customSystemPrompt || '',
          judgeSystemPrompt: s.judgeSystemPrompt || '',
        });
        setFlags({
          hasOpenaiApiKey: Boolean(s.hasOpenaiApiKey),
          hasAnthropicApiKey: Boolean(s.hasAnthropicApiKey),
          hasGeminiApiKey: Boolean(s.hasGeminiApiKey),
          hasPerplexityApiKey: Boolean(s.hasPerplexityApiKey),
          hasDataForSeoApiKey: Boolean(s.hasDataForSeoApiKey),
          hasSerpApiKey: Boolean(s.hasSerpApiKey),
          hasScrapingApiKey: Boolean(s.hasScrapingApiKey),
        });
      } catch {
        if (active) setStatus({ type: 'err', text: 'Failed to load settings from /api/settings.' });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: 'err', text: data.error || 'Failed to save settings.' });
        return;
      }
      if (data.settings) {
        const s = data.settings;
        setForm((prev) => ({
          ...prev,
          openaiApiKey: s.openaiApiKey || '',
          anthropicApiKey: s.anthropicApiKey || '',
          geminiApiKey: s.geminiApiKey || '',
          perplexityApiKey: s.perplexityApiKey || '',
          dataForSeoApiKey: s.dataForSeoApiKey || '',
          useDataForSeo: s.useDataForSeo !== false,
          serpApiKey: s.serpApiKey || '',
          scrapingApiKey: s.scrapingApiKey || '',
          ollamaBaseUrl: s.ollamaBaseUrl || prev.ollamaBaseUrl,
        }));
        setFlags({
          hasOpenaiApiKey: Boolean(s.hasOpenaiApiKey),
          hasAnthropicApiKey: Boolean(s.hasAnthropicApiKey),
          hasGeminiApiKey: Boolean(s.hasGeminiApiKey),
          hasPerplexityApiKey: Boolean(s.hasPerplexityApiKey),
          hasDataForSeoApiKey: Boolean(s.hasDataForSeoApiKey),
          hasSerpApiKey: Boolean(s.hasSerpApiKey),
          hasScrapingApiKey: Boolean(s.hasScrapingApiKey),
        });
      }
      setStatus({ type: 'ok', text: 'All settings saved to local PostgreSQL.' });
      onSettingsSaved?.();
    } catch {
      setStatus({ type: 'err', text: 'Network error while saving settings.' });
    } finally {
      setSaving(false);
    }
  };

  const toggleShow = (field: string) => {
    setVisibleKeys((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const providerKeyRows: {
    field: keyof SettingsFormState;
    modelField?: keyof SettingsFormState;
    modelPlaceholder?: string;
    flagKey: keyof KeyFlags;
    label: string;
    placeholder: string;
    hint: string;
  }[] = [
    { field: 'openaiApiKey', modelField: 'openaiModel', modelPlaceholder: 'default model', flagKey: 'hasOpenaiApiKey', label: 'OpenAI API Key', placeholder: 'sk-...', hint: 'ChatGPT Search & evaluation.' },
    { field: 'anthropicApiKey', modelField: 'anthropicModel', modelPlaceholder: 'default model', flagKey: 'hasAnthropicApiKey', label: 'Anthropic API Key', placeholder: 'sk-ant-...', hint: 'Claude queries & judge.' },
    { field: 'geminiApiKey', modelField: 'geminiModel', modelPlaceholder: 'default model', flagKey: 'hasGeminiApiKey', label: 'Google Gemini API Key', placeholder: 'AIza...', hint: 'Gemini Search & grounding.' },
    { field: 'perplexityApiKey', modelField: 'perplexityModel', modelPlaceholder: 'sonar', flagKey: 'hasPerplexityApiKey', label: 'Perplexity API Key', placeholder: 'pplx-...', hint: 'Perplexity Sonar citations.' },
    { field: 'dataForSeoApiKey', flagKey: 'hasDataForSeoApiKey', label: 'DataForSEO API Key', placeholder: 'base64 login:password', hint: 'Optional: live Google AI Overview & AI Mode.' },
    { field: 'serpApiKey', flagKey: 'hasSerpApiKey', label: 'SerpAPI Key', placeholder: '...', hint: 'Optional fallback SERP provider.' },
    { field: 'scrapingApiKey', flagKey: 'hasScrapingApiKey', label: 'Firecrawl / Scraping Key', placeholder: 'fc-...', hint: 'Used when Scraping Provider is set to Firecrawl.' },
  ];

  const configuredCount = Object.values(flags).filter(Boolean).length;

  return (
    <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* ── CARD 1: BYOK PROVIDER API KEYS & MODEL OVERRIDES ── */}
      <ClayCard className="p-5 flex flex-col gap-4 md:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4 text-zinc-700" />
            </div>
            <div className="min-w-0">
              <h3 className="clay-title text-sm font-semibold">API Keys &amp; Model Overrides</h3>
              <p className="clay-muted text-xs">
                Stored locally in PostgreSQL (encrypted when <span className="font-mono">ENCRYPTION_KEY</span> is set). Masked keys stay unchanged on save.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-zinc-100 text-zinc-700 border border-zinc-200 font-mono">
            {configuredCount} / {providerKeyRows.length} configured
          </span>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 text-xs text-zinc-500 py-6">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading local settings…</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {providerKeyRows.map(({ field, modelField, modelPlaceholder, flagKey, label, placeholder, hint }) => {
              const isSet = Boolean(flags[flagKey]);
              const isVisible = Boolean(visibleKeys[field]);
              return (
                <div key={field} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor={`cfg-${field}`} className="text-xs font-medium text-zinc-800">
                      {label}
                    </label>
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
                        isSet
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-zinc-50 text-zinc-500 border-zinc-200'
                      }`}
                    >
                      {isSet ? 'set' : 'empty'}
                    </span>
                  </div>
                  <div className="relative flex items-center">
                    <input
                      id={`cfg-${field}`}
                      type={isVisible ? 'text' : 'password'}
                      autoComplete="off"
                      value={String(form[field] ?? '')}
                      onChange={(e) => setForm((prev) => ({ ...prev, [field]: e.target.value }))}
                      placeholder={placeholder}
                      className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 pr-9 text-xs font-mono text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/15 focus:border-zinc-400"
                    />
                    <button
                      type="button"
                      onClick={() => toggleShow(field)}
                      aria-label={isVisible ? `Hide ${label}` : `Show ${label}`}
                      className="absolute right-2.5 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                    >
                      {isVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  {modelField && (
                    <input
                      id={`cfg-${modelField}`}
                      type="text"
                      value={String(form[modelField] ?? '')}
                      onChange={(e) => setForm((prev) => ({ ...prev, [modelField]: e.target.value }))}
                      placeholder={`Model override (${modelPlaceholder || 'default'})`}
                      className="w-full rounded-lg border border-zinc-200 bg-zinc-50/70 px-3 py-1.5 text-[11px] font-mono text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/10"
                    />
                  )}
                  <span className="text-[11px] text-zinc-500">{hint}</span>
                </div>
              );
            })}

            {/* Ollama local endpoint + model */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="cfg-ollamaBaseUrl" className="text-xs font-medium text-zinc-800">
                Ollama Base URL &amp; Model (optional)
              </label>
              <input
                id="cfg-ollamaBaseUrl"
                type="text"
                value={form.ollamaBaseUrl}
                onChange={(e) => setForm((prev) => ({ ...prev, ollamaBaseUrl: e.target.value }))}
                placeholder="http://localhost:11434"
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-mono text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/15"
              />
              <input
                id="cfg-ollamaModel"
                type="text"
                value={form.ollamaModel}
                onChange={(e) => setForm((prev) => ({ ...prev, ollamaModel: e.target.value }))}
                placeholder="Model override (e.g. llama3.1)"
                className="w-full rounded-lg border border-zinc-200 bg-zinc-50/70 px-3 py-1.5 text-[11px] font-mono text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900/10"
              />
              <span className="text-[11px] text-zinc-500">Use local open-weight models via Ollama.</span>
            </div>

            {/* Crawler & DataForSEO toggles */}
            <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-zinc-100">
              <div className="flex flex-col gap-1">
                <label htmlFor="cfg-scrapingProvider" className="text-xs font-medium text-zinc-800">
                  Web Crawler Provider
                </label>
                <select
                  id="cfg-scrapingProvider"
                  value={form.scrapingProvider}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      scrapingProvider: e.target.value === 'firecrawl' ? 'firecrawl' : 'builtin',
                    }))
                  }
                  className="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs text-zinc-900"
                >
                  <option value="builtin">Built-in HTTP / Cheerio crawler (free)</option>
                  <option value="firecrawl">Firecrawl (requires Firecrawl API key)</option>
                </select>
              </div>

              <div className="flex items-end pb-1.5">
                <label className="flex items-center gap-2 text-xs text-zinc-700 cursor-pointer">
                  <input
                    id="cfg-useDataForSeo"
                    type="checkbox"
                    checked={form.useDataForSeo}
                    onChange={(e) => setForm((prev) => ({ ...prev, useDataForSeo: e.target.checked }))}
                    className="rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
                  />
                  <span>Enable DataForSEO for Google AI Overview &amp; AI Mode</span>
                </label>
              </div>
            </div>
          </div>
        )}
      </ClayCard>

      {/* ── CARD 2: JUDGE, PROMPT GENERATOR & SYSTEM PROMPTS ── */}
      <ClayCard className="p-5 flex flex-col gap-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-center shrink-0">
            <Cpu className="w-4 h-4 text-zinc-700" />
          </div>
          <div>
            <h3 className="clay-title text-sm font-semibold">Judge, Prompt Generator &amp; Prompts</h3>
            <p className="clay-muted text-xs">Backend-compatible engine selectors and custom prompt instructions.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="cfg-judgeEngine" className="text-xs font-medium text-zinc-800">Judge Engine</label>
            <select
              id="cfg-judgeEngine"
              value={form.judgeEngine}
              onChange={(e) => setForm((prev) => ({ ...prev, judgeEngine: e.target.value as SettingsFormState['judgeEngine'] }))}
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs text-zinc-900"
            >
              <option value="auto">Auto (first configured)</option>
              <option value="openai">OpenAI</option>
              <option value="gemini">Gemini</option>
              <option value="claude">Claude (Anthropic)</option>
              <option value="ollama">Ollama (local)</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="cfg-judgeModel" className="text-xs font-medium text-zinc-800">Judge Model Override</label>
            <input
              id="cfg-judgeModel"
              type="text"
              value={form.judgeModel}
              onChange={(e) => setForm((prev) => ({ ...prev, judgeModel: e.target.value }))}
              placeholder="default"
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs font-mono text-zinc-900 placeholder:text-zinc-400"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="cfg-promptGenEngine" className="text-xs font-medium text-zinc-800">Prompt Generator Engine</label>
            <select
              id="cfg-promptGenEngine"
              value={form.promptGeneratorEngine}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, promptGeneratorEngine: e.target.value as SettingsFormState['promptGeneratorEngine'] }))
              }
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs text-zinc-900"
            >
              <option value="auto">Auto</option>
              <option value="gemini">Gemini</option>
              <option value="openai">OpenAI</option>
              <option value="claude">Claude (Anthropic)</option>
              <option value="ollama">Ollama (local)</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="cfg-promptGenModel" className="text-xs font-medium text-zinc-800">Prompt Generator Model</label>
            <input
              id="cfg-promptGenModel"
              type="text"
              value={form.promptGeneratorModel}
              onChange={(e) => setForm((prev) => ({ ...prev, promptGeneratorModel: e.target.value }))}
              placeholder="default"
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs font-mono text-zinc-900 placeholder:text-zinc-400"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="cfg-customPrompt" className="text-xs font-medium text-zinc-800">Custom System Prompt (optional)</label>
          <textarea
            id="cfg-customPrompt"
            rows={2}
            value={form.customSystemPrompt}
            onChange={(e) => setForm((prev) => ({ ...prev, customSystemPrompt: e.target.value }))}
            placeholder="Optional extra instruction sent to query models…"
            className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="cfg-judgePrompt" className="text-xs font-medium text-zinc-800">Judge System Prompt (optional)</label>
          <textarea
            id="cfg-judgePrompt"
            rows={2}
            value={form.judgeSystemPrompt}
            onChange={(e) => setForm((prev) => ({ ...prev, judgeSystemPrompt: e.target.value }))}
            placeholder="Optional custom scoring rubric instructions…"
            className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400"
          />
        </div>
      </ClayCard>

      {/* ── CARD 3: LOCALE, TOOLS & LOCAL MODE ── */}
      <div className="flex flex-col gap-4">
        <ClayCard className="p-5 flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-center shrink-0">
              <Globe className="w-4 h-4 text-zinc-700" />
            </div>
            <div>
              <h3 className="clay-title text-sm font-semibold">Default Language</h3>
              <p className="clay-muted text-xs">Default locale for generated audit prompts and reports.</p>
            </div>
          </div>
          <select
            id="cfg-defaultLocale"
            value={form.defaultLocale}
            onChange={(e) => setForm((prev) => ({ ...prev, defaultLocale: e.target.value === 'sl' ? 'sl' : 'en' }))}
            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs text-zinc-900"
          >
            <option value="en">English (en)</option>
            <option value="sl">Slovenian (sl)</option>
          </select>
        </ClayCard>

        <ClayCard className="p-5 flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4 text-zinc-700" />
            </div>
            <div>
              <h3 className="clay-title text-sm font-semibold">Tools &amp; Tracking</h3>
              <p className="clay-muted text-xs">Quick access to audit archive and GA4 AI-referral setup.</p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onOpenHistory}
              className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50/70 px-3.5 py-2.5 text-left hover:bg-zinc-100 transition-colors cursor-pointer"
            >
              <div>
                <div className="text-xs font-semibold text-zinc-900">Audit History</div>
                <div className="text-[11px] text-zinc-500">{auditCount} saved scan(s)</div>
              </div>
              <History className="w-4 h-4 text-zinc-500 shrink-0" />
            </button>
            <button
              type="button"
              onClick={onOpenGa4Modal}
              className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50/70 px-3.5 py-2.5 text-left hover:bg-zinc-100 transition-colors cursor-pointer"
            >
              <div>
                <div className="text-xs font-semibold text-zinc-900">GA4 AI Referral Tracking</div>
                <div className="text-[11px] text-zinc-500">Filter traffic from ChatGPT, Perplexity &amp; Copilot</div>
              </div>
              <BarChart3 className="w-4 h-4 text-zinc-500 shrink-0" />
            </button>
          </div>
        </ClayCard>

        <ClayCard className="p-5 flex flex-col gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4 text-zinc-700" />
            </div>
            <div>
              <h3 className="clay-title text-sm font-semibold">Local Mode</h3>
              <p className="clay-muted text-xs">Single-user · no accounts, no billing, no telemetry.</p>
            </div>
          </div>
          <p className="text-[11px] leading-relaxed text-zinc-600">
            Default bind is <span className="font-mono">127.0.0.1</span>. Set <span className="font-mono">APP_PASSWORD</span> in{' '}
            <span className="font-mono">.env</span> before exposing behind a reverse proxy.
          </p>
        </ClayCard>
      </div>

      {/* ── SAVE BAR ── */}
      <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2 text-xs min-h-[20px]">
          {status?.type === 'ok' && (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="text-emerald-700 font-medium">{status.text}</span>
            </>
          )}
          {status?.type === 'err' && (
            <>
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="text-rose-700 font-medium">{status.text}</span>
            </>
          )}
          {!status && <span className="text-zinc-500">Changes apply immediately to subsequent audits.</span>}
        </div>
        <button
          type="submit"
          disabled={saving || loading}
          className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50 transition-colors cursor-pointer"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          <span>{saving ? 'Saving…' : 'Save Settings'}</span>
        </button>
      </div>

      {/* ── CARD 4: WHITE-LABEL BRANDING ── */}
      <div className="md:col-span-2">
        <WhiteLabelCard
          currentUser={currentUser}
          initialBranding={agencySettings}
          onBrandingSaved={onBrandingSaved}
        />
      </div>
    </form>
  );
}
