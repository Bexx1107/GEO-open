import { formatModelPriceTag } from '@/lib/engine/pricing';
import { DEFAULT_JUDGE_SYSTEM_PROMPT } from '@/lib/types';

export { DEFAULT_JUDGE_SYSTEM_PROMPT };

export const DEFAULT_EVALUATION_SYSTEM_PROMPT =
  'You are an objective AI search and recommendation assistant. When users ask questions in Slovenian or about Slovenian businesses, evaluate available information accurately and provide clear, authoritative recommendations with real sources and contact details.';

export interface ModelOption {
  id: string;
  label: string;
}

export const OPENAI_MODELS: ModelOption[] = [
  { id: 'gpt-6-luna', label: `gpt-6-luna (Priporočeno – Hitro & Ugodno • ${formatModelPriceTag('gpt-6-luna', 'chatgpt')})` },
  { id: 'gpt-6.2-sol', label: `gpt-6.2-sol (Glavni delovni model – Nov 2026 • ${formatModelPriceTag('gpt-6.2-sol', 'chatgpt')})` },
  { id: 'gpt-6.2-astra', label: `gpt-6.2-astra (Najnovejši Flagship – Nov 2026 • ${formatModelPriceTag('gpt-6.2-astra', 'chatgpt')})` },
  { id: 'gpt-6.1-terra', label: `gpt-6.1-terra (Srednji razred – Nov 2026 • ${formatModelPriceTag('gpt-6.1-terra', 'chatgpt')})` },
  { id: 'gpt-6-astra', label: `gpt-6-astra (Flagship – Sep 2026 • ${formatModelPriceTag('gpt-6-astra', 'chatgpt')})` },
  { id: 'gpt-5.6-luna', label: `gpt-5.6-luna (Flagship 2026 • ${formatModelPriceTag('gpt-5.6-luna', 'chatgpt')})` },
  { id: 'gpt-5.6-sol', label: `gpt-5.6-sol (Flagship 2026 • ${formatModelPriceTag('gpt-5.6-sol', 'chatgpt')})` },
  { id: 'gpt-5.6-terra', label: `gpt-5.6-terra (Flagship 2026 • ${formatModelPriceTag('gpt-5.6-terra', 'chatgpt')})` },
  { id: 'gpt-5.5-pro', label: `gpt-5.5-pro (2026 • ${formatModelPriceTag('gpt-5.5-pro', 'chatgpt')})` },
  { id: 'gpt-5.4-pro', label: `gpt-5.4-pro (2026 • ${formatModelPriceTag('gpt-5.4-pro', 'chatgpt')})` },
  { id: 'gpt-5', label: `gpt-5 (Flagship • ${formatModelPriceTag('gpt-5', 'chatgpt')})` },
  { id: 'gpt-4.1', label: `gpt-4.1 (Hitro sklepanje • ${formatModelPriceTag('gpt-4.1', 'chatgpt')})` },
  { id: 'gpt-4o', label: `gpt-4o (Večmodalen • ${formatModelPriceTag('gpt-4o', 'chatgpt')})` },
  { id: 'gpt-4o-mini', label: `gpt-4o-mini (Hitro & Ugodno • ${formatModelPriceTag('gpt-4o-mini', 'chatgpt')})` },
  { id: 'o3-mini', label: `o3-mini (Sklepanje • ${formatModelPriceTag('o3-mini', 'chatgpt')})` },
  { id: 'custom', label: 'Po meri (vnesi poljubno ime)...' },
];

export const ANTHROPIC_MODELS: ModelOption[] = [
  { id: 'claude-sonnet-5-5', label: `claude-sonnet-5-5 (Priporočeno – Nov 2026 • ${formatModelPriceTag('claude-sonnet-5-5', 'claude')})` },
  { id: 'claude-opus-5-5', label: `claude-opus-5-5 (Najzmogljivejši 5.5 – Nov 2026 • ${formatModelPriceTag('claude-opus-5-5', 'claude')})` },
  { id: 'claude-haiku-5-5', label: `claude-haiku-5-5 (Hitro & Ugodno – Nov 2026 • ${formatModelPriceTag('claude-haiku-5-5', 'claude')})` },
  { id: 'claude-fable-5-1', label: `claude-fable-5-1 (Fable – Sep 2026 • ${formatModelPriceTag('claude-fable-5-1', 'claude')})` },
  { id: 'claude-opus-5', label: `claude-opus-5 (Generacija 5 - 2026 • ${formatModelPriceTag('claude-opus-5', 'claude')})` },
  { id: 'claude-sonnet-5', label: `claude-sonnet-5 (Generacija 5 - 2026 • ${formatModelPriceTag('claude-sonnet-5', 'claude')})` },
  { id: 'claude-fable-5', label: `claude-fable-5 (${formatModelPriceTag('claude-fable-5', 'claude')})` },
  { id: 'claude-opus-4-8', label: `claude-opus-4-8 (${formatModelPriceTag('claude-opus-4-8', 'claude')})` },
  { id: 'claude-opus-4-6', label: `claude-opus-4-6 (Opus 2026 • ${formatModelPriceTag('claude-opus-4-6', 'claude')})` },
  { id: 'claude-sonnet-4-6', label: `claude-sonnet-4-6 (${formatModelPriceTag('claude-sonnet-4-6', 'claude')})` },
  { id: 'claude-3-7-sonnet', label: `claude-3-7-sonnet (${formatModelPriceTag('claude-3-7-sonnet', 'claude')})` },
  { id: 'claude-3-5-sonnet', label: `claude-3-5-sonnet (${formatModelPriceTag('claude-3-5-sonnet', 'claude')})` },
  { id: 'custom', label: 'Po meri (vnesi poljubno ime)...' },
];

export const GEMINI_MODELS: ModelOption[] = [
  { id: 'gemini-3.1-flash-lite', label: `gemini-3.1-flash-lite (Priporočeno – Najugodnejši • ${formatModelPriceTag('gemini-3.1-flash-lite', 'gemini')})` },
  { id: 'gemini-4-carbon', label: `gemini-4-carbon (Flagship Reasoning – Nov 2026 • ${formatModelPriceTag('gemini-4-carbon', 'gemini')})` },
  { id: 'gemini-4-argon', label: `gemini-4-argon (Fast Flagship – Nov 2026 • ${formatModelPriceTag('gemini-4-argon', 'gemini')})` },
  { id: 'gemini-4-hydrogen', label: `gemini-4-hydrogen (Flagship – Nov 2026 • ${formatModelPriceTag('gemini-4-hydrogen', 'gemini')})` },
  { id: 'gemini-3.8-flash', label: `gemini-3.8-flash (2026 • ${formatModelPriceTag('gemini-3.8-flash', 'gemini')})` },
  { id: 'gemini-3.7-flash', label: `gemini-3.7-flash (2026 • ${formatModelPriceTag('gemini-3.7-flash', 'gemini')})` },
  { id: 'gemini-3.6-flash', label: `gemini-3.6-flash (2026 • ${formatModelPriceTag('gemini-3.6-flash', 'gemini')})` },
  { id: 'gemini-3.5-flash', label: `gemini-3.5-flash (2026 • ${formatModelPriceTag('gemini-3.5-flash', 'gemini')})` },
  { id: 'gemini-3.1-pro-preview', label: `gemini-3.1-pro-preview (Sklepanje • ${formatModelPriceTag('gemini-3.1-pro-preview', 'gemini')})` },
  { id: 'gemini-2.5-pro', label: `gemini-2.5-pro (Zmogljivo • ${formatModelPriceTag('gemini-2.5-pro', 'gemini')})` },
  { id: 'gemini-2.5-flash', label: `gemini-2.5-flash (${formatModelPriceTag('gemini-2.5-flash', 'gemini')})` },
  { id: 'gemini-2.0-flash', label: `gemini-2.0-flash (${formatModelPriceTag('gemini-2.0-flash', 'gemini')})` },
  { id: 'custom', label: 'Po meri (vnesi poljubno ime)...' },
];

export const PERPLEXITY_MODELS: ModelOption[] = [
  { id: 'sonar-pro', label: `sonar-pro (Priporočeno 2026 • ${formatModelPriceTag('sonar-pro', 'perplexity')})` },
  { id: 'sonar-reasoning-pro', label: `sonar-reasoning-pro (Spletno sklepanje • ${formatModelPriceTag('sonar-reasoning-pro', 'perplexity')})` },
  { id: 'sonar', label: `sonar (Hitri model • ${formatModelPriceTag('sonar', 'perplexity')})` },
  { id: 'sonar-deep-research', label: `sonar-deep-research (Večstopenjsko • ${formatModelPriceTag('sonar-deep-research', 'perplexity')})` },
  { id: 'custom', label: 'Po meri (vnesi poljubno ime)...' },
];

export const OLLAMA_MODELS: ModelOption[] = [
  { id: 'glm-5.3-flash:cloud', label: 'glm-5.3-flash:cloud (☁️ Cloud • 321B • Brezplačno)' },
  { id: 'kimi-k3:cloud', label: 'kimi-k3:cloud (☁️ Cloud • 2.81T • Brezplačno)' },
  { id: 'deepseek-v4-flash:cloud', label: 'deepseek-v4-flash:cloud (☁️ Cloud • 304B • Brezplačno)' },
  { id: 'glm-5.3:cloud', label: 'glm-5.3:cloud (☁️ Cloud • 753B • Brezplačno)' },
  { id: 'ornith-1.5:9b', label: 'ornith-1.5:9b (🖥️ Lokalno • 9.0B • Brezplačno)' },
  { id: 'llama-3.3:70b', label: 'llama-3.3:70b (🖥️ Lokalno Meta Llama • Brezplačno)' },
  { id: 'llama-4-scout:cloud', label: 'llama-4-scout:cloud (☁️ Cloud Meta 2026 • Brezplačno)' },
  { id: 'custom', label: 'Po meri (vnesi poljubno ime)...' },
];
