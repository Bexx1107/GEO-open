import { NextRequest, NextResponse } from 'next/server';
import { DataStore } from '@/lib/db/store';
import { formatModelPriceTag } from '@/lib/engine/pricing';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) {
    return NextResponse.json({ error: 'Zahtevana je prijava' }, { status: 401 });
  }

  const settings = await DataStore.getSettings();

  const results: {
    openai: { id: string; label: string }[];
    anthropic: { id: string; label: string }[];
    gemini: { id: string; label: string }[];
    perplexity: { id: string; label: string }[];
    ollama: { id: string; label: string }[];
  } = {
    openai: [],
    anthropic: [],
    gemini: [],
    perplexity: [
      { id: 'sonar-pro', label: `sonar-pro (Priporočeno 2026 • ${formatModelPriceTag('sonar-pro', 'perplexity')})` },
      { id: 'sonar-reasoning-pro', label: `sonar-reasoning-pro (Spletno sklepanje • ${formatModelPriceTag('sonar-reasoning-pro', 'perplexity')})` },
      { id: 'sonar', label: `sonar (Hitri model • ${formatModelPriceTag('sonar', 'perplexity')})` },
      { id: 'sonar-deep-research', label: `sonar-deep-research (Večstopenjsko • ${formatModelPriceTag('sonar-deep-research', 'perplexity')})` },
    ],
    ollama: [],
  };

  // 1. Fetch OpenAI live models
  const openaiKey = settings.openaiApiKey || process.env.OPENAI_API_KEY;
  if (openaiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/models', {
        headers: { Authorization: `Bearer ${openaiKey}` },
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.data)) {
          const chatModels = data.data
            .map((m: any) => m.id as string)
            .filter((id: string) => {
              const lower = id.toLowerCase();
              return (
                (lower.startsWith('gpt-') || lower.startsWith('o1') || lower.startsWith('o3') || lower.startsWith('chat-')) &&
                !lower.includes('image') &&
                !lower.includes('dall-e') &&
                !lower.includes('realtime') &&
                !lower.includes('audio') &&
                !lower.includes('transcribe') &&
                !lower.includes('tts') &&
                !lower.includes('instruct') &&
                !lower.includes('embedding') &&
                !lower.includes('babbage') &&
                !lower.includes('davinci') &&
                !lower.includes('whisper') &&
                !lower.includes('codex')
              );
            });

          // Priority ordering with latest 2026 models
          const priority = [
            'gpt-6-luna',
            'gpt-6-astra',
            'gpt-5.6-luna',
            'gpt-5.6-sol',
            'gpt-5.6-terra',
            'gpt-5.5-pro',
            'gpt-5.5',
            'gpt-5.4-pro',
            'gpt-5.4',
            'gpt-5.4-mini',
            'gpt-5.4-nano',
            'gpt-5.2-pro',
            'gpt-5.2',
            'gpt-5.1',
            'gpt-5',
            'gpt-5-pro',
            'gpt-5-mini',
            'gpt-4.1',
            'gpt-4.1-mini',
            'gpt-4o',
            'gpt-4o-mini',
            'o3-mini',
            'o3',
            'o1',
            'gpt-5-search-api',
            'gpt-4o-search-preview',
          ];

          const sorted = Array.from(new Set([...priority.filter((p) => chatModels.includes(p)), ...chatModels]));

          results.openai = sorted.slice(0, 25).map((id) => {
            let tag = '';
            if (id === 'gpt-6-luna') tag = ' (Priporočeno – Hitro & Ugodno)';
            else if (id === 'gpt-6-astra') tag = ' (Najnovejši Flagship – September 2026)';
            else if (id === 'gpt-5.6-luna') tag = ' (Flagship 2026)';
            else if (id.startsWith('gpt-5.6')) tag = ' (Flagship 2026)';
            else if (id.startsWith('gpt-5.5') || id.startsWith('gpt-5.4')) tag = ' (2026)';
            else if (id === 'gpt-4o') tag = ' (Večmodalen)';
            else if (id.includes('search')) tag = ' (Spletno iskanje)';
            else if (id.includes('mini')) tag = ' (Hitro)';
            else if (id.includes('pro')) tag = ' (Zmogljivo)';

            const price = formatModelPriceTag(id, 'chatgpt');
            const priceStr = price ? ` • ${price}` : '';
            return { id, label: `${id}${tag}${priceStr}` };
          });
        }
      }
    } catch {
      // ignore
    }
  }

  // 2. Fetch Gemini live models
  const geminiKey = settings.geminiApiKey || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (geminiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${geminiKey}`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.models)) {
          const geminiModels = data.models
            .map((m: any) => m.name.replace(/^models\//, '') as string)
            .filter((id: string) => {
              const lower = id.toLowerCase();
              return (
                (lower.startsWith('gemini-') || lower.startsWith('gemma-') || lower.startsWith('deep-research-')) &&
                !lower.includes('image') &&
                !lower.includes('imagen') &&
                !lower.includes('veo') &&
                !lower.includes('lyria') &&
                !lower.includes('audio') &&
                !lower.includes('tts') &&
                !lower.includes('transcribe') &&
                !lower.includes('embedding') &&
                !lower.includes('aqa') &&
                !lower.includes('nano-banana') &&
                !lower.includes('robotics') &&
                !lower.includes('computer-use')
              );
            });

          const priorityGemini = [
            'gemini-3.1-flash-lite',
            'gemini-4-hydrogen',
            'gemini-3.5-flash-lite',
            'gemini-3.8-flash',
            'gemini-3.7-flash',
            'gemini-3.6-flash',
            'gemini-3.5-flash',
            'gemini-3.1-pro-preview',
            'gemini-3-flash-preview',
            'gemini-2.5-pro',
            'gemini-2.5-flash',
            'gemini-2.5-flash-lite',
            'gemini-2.0-flash',
            'gemini-flash-latest',
            'gemini-pro-latest',
            'deep-research-max-preview-04-2026',
            'deep-research-preview-04-2026',
          ];

          const sortedGemini = Array.from(
            new Set([...priorityGemini.filter((p) => geminiModels.includes(p)), ...geminiModels])
          );

          results.gemini = sortedGemini.slice(0, 20).map((id) => {
            let tag = '';
            if (id === 'gemini-3.1-flash-lite') tag = ' (Priporočeno – Najugodnejši)';
            else if (id === 'gemini-4-hydrogen') tag = ' (Najnovejši Flagship – November 2026)';
            else if (id.startsWith('gemini-3.8') || id.startsWith('gemini-3.7') || id.startsWith('gemini-3.6') || id.startsWith('gemini-3.5')) tag = ' (2026)';
            else if (id.includes('pro')) tag = ' (Sklepanje)';
            else if (id.includes('research')) tag = ' (Raziskovanje)';

            const price = formatModelPriceTag(id, 'gemini');
            const priceStr = price ? ` • ${price}` : '';
            return { id, label: `${id}${tag}${priceStr}` };
          });
        }
      }
    } catch {
      // ignore
    }
  }

  // 3. Fetch Anthropic live models
  const anthropicKey = settings.anthropicApiKey || process.env.ANTHROPIC_API_KEY;
  if (anthropicKey) {
    try {
      const res = await fetch('https://api.anthropic.com/v1/models', {
        headers: {
          'x-api-key': anthropicKey,
          'anthropic-version': '2023-06-01',
        },
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.data)) {
          const anthropicIds = data.data
            .map((m: any) => m.id as string)
            .filter((id: string) => !id.toLowerCase().includes('embedding'));

          const priorityClaude = [
            'claude-fable-5-1',
            'claude-opus-5',
            'claude-sonnet-5',
            'claude-fable-5',
            'claude-opus-4-8',
            'claude-opus-4-7',
            'claude-sonnet-4-6',
            'claude-opus-4-6',
            'claude-haiku-4-5-20251001',
            'claude-sonnet-4-5-20250929',
            'claude-opus-4-5-20251101',
            'claude-3-7-sonnet',
            'claude-3-5-sonnet',
          ];

          const sortedClaude = Array.from(
            new Set([...priorityClaude.filter((p) => anthropicIds.includes(p)), ...anthropicIds])
          );

          results.anthropic = sortedClaude.slice(0, 15).map((id) => {
            let tag = '';
            if (id === 'claude-fable-5-1') tag = ' (Najnovejši – September 2026)';
            else if (id.includes('opus-5') || id.includes('sonnet-5')) tag = ' (Generacija 5 - 2026)';
            else if (id.includes('opus-4')) tag = ' (Generacija 4)';

            const price = formatModelPriceTag(id, 'claude');
            const priceStr = price ? ` • ${price}` : '';
            return { id, label: `${id}${tag}${priceStr}` };
          });
        }
      }
    } catch {
      // ignore
    }
  }

  // 4. Fetch Ollama / Llama live models (Local & Cloud models)
  const ollamaBaseUrl = settings.ollamaBaseUrl || process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
  try {
    const res = await fetch(`${ollamaBaseUrl}/api/tags`, {
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.models) && data.models.length > 0) {
        results.ollama = data.models.map((m: any) => {
          const id = (m.name || m.model || '') as string;
          const isCloud = id.includes(':cloud') || !!m.remote_host || !!m.remote_model;
          const paramSize = m.details?.parameter_size ? ` • ${m.details.parameter_size}` : '';
          const quant = m.details?.quantization_level ? ` (${m.details.quantization_level})` : '';

          let label = id;
          if (isCloud) {
            label = `${id} (☁️ Cloud${paramSize} • Brezplačno)`;
          } else {
            label = `${id} (🖥️ Lokalno${paramSize}${quant} • Brezplačno)`;
          }
          return { id, label };
        });
      }
    }
  } catch {
    // ignore
  }

  // Fallbacks if APIs weren't called or failed
  if (results.openai.length === 0) {
    results.openai = [
      { id: 'gpt-6-astra', label: `gpt-6-astra (Najnovejši Flagship – September 2026 • ${formatModelPriceTag('gpt-6-astra', 'chatgpt')})` },
      { id: 'gpt-5.6-luna', label: `gpt-5.6-luna (Flagship 2026 – Priporočeno • ${formatModelPriceTag('gpt-5.6-luna', 'chatgpt')})` },
      { id: 'gpt-5.6-sol', label: `gpt-5.6-sol (Flagship 2026 • ${formatModelPriceTag('gpt-5.6-sol', 'chatgpt')})` },
      { id: 'gpt-5.6-terra', label: `gpt-5.6-terra (Flagship 2026 • ${formatModelPriceTag('gpt-5.6-terra', 'chatgpt')})` },
      { id: 'gpt-5.5-pro', label: `gpt-5.5-pro (2026 • ${formatModelPriceTag('gpt-5.5-pro', 'chatgpt')})` },
      { id: 'gpt-5.4-pro', label: `gpt-5.4-pro (2026 • ${formatModelPriceTag('gpt-5.4-pro', 'chatgpt')})` },
      { id: 'gpt-5', label: `gpt-5 (Flagship • ${formatModelPriceTag('gpt-5', 'chatgpt')})` },
      { id: 'gpt-4.1', label: `gpt-4.1 (Hitro sklepanje • ${formatModelPriceTag('gpt-4.1', 'chatgpt')})` },
      { id: 'gpt-4o', label: `gpt-4o (Večmodalen • ${formatModelPriceTag('gpt-4o', 'chatgpt')})` },
      { id: 'gpt-4o-mini', label: `gpt-4o-mini (Hitro & Ugodno • ${formatModelPriceTag('gpt-4o-mini', 'chatgpt')})` },
      { id: 'o3-mini', label: `o3-mini (Sklepanje • ${formatModelPriceTag('o3-mini', 'chatgpt')})` },
    ];
  }

  if (results.gemini.length === 0) {
    results.gemini = [
      { id: 'gemini-4-hydrogen', label: `gemini-4-hydrogen (Najnovejši Priporočeno – November 2026 • ${formatModelPriceTag('gemini-4-hydrogen', 'gemini')})` },
      { id: 'gemini-3.8-flash', label: `gemini-3.8-flash (2026 • ${formatModelPriceTag('gemini-3.8-flash', 'gemini')})` },
      { id: 'gemini-3.7-flash', label: `gemini-3.7-flash (2026 • ${formatModelPriceTag('gemini-3.7-flash', 'gemini')})` },
      { id: 'gemini-3.6-flash', label: `gemini-3.6-flash (2026 • ${formatModelPriceTag('gemini-3.6-flash', 'gemini')})` },
      { id: 'gemini-3.5-flash', label: `gemini-3.5-flash (2026 • ${formatModelPriceTag('gemini-3.5-flash', 'gemini')})` },
      { id: 'gemini-3.1-pro-preview', label: `gemini-3.1-pro-preview (Sklepanje • ${formatModelPriceTag('gemini-3.1-pro-preview', 'gemini')})` },
      { id: 'gemini-2.5-pro', label: `gemini-2.5-pro (Zmogljivo • ${formatModelPriceTag('gemini-2.5-pro', 'gemini')})` },
      { id: 'gemini-2.5-flash', label: `gemini-2.5-flash (${formatModelPriceTag('gemini-2.5-flash', 'gemini')})` },
      { id: 'gemini-2.0-flash', label: `gemini-2.0-flash (${formatModelPriceTag('gemini-2.0-flash', 'gemini')})` },
    ];
  }

  if (results.anthropic.length === 0) {
    results.anthropic = [
      { id: 'claude-fable-5-1', label: `claude-fable-5-1 (Najnovejši – September 2026 • ${formatModelPriceTag('claude-fable-5-1', 'claude')})` },
      { id: 'claude-opus-5', label: `claude-opus-5 (Generacija 5 • ${formatModelPriceTag('claude-opus-5', 'claude')})` },
      { id: 'claude-sonnet-5', label: `claude-sonnet-5 (Generacija 5 • ${formatModelPriceTag('claude-sonnet-5', 'claude')})` },
      { id: 'claude-fable-5', label: `claude-fable-5 (${formatModelPriceTag('claude-fable-5', 'claude')})` },
      { id: 'claude-opus-4-8', label: `claude-opus-4-8 (${formatModelPriceTag('claude-opus-4-8', 'claude')})` },
      { id: 'claude-opus-4-6', label: `claude-opus-4-6 (Opus 2026 • ${formatModelPriceTag('claude-opus-4-6', 'claude')})` },
      { id: 'claude-sonnet-4-6', label: `claude-sonnet-4-6 (${formatModelPriceTag('claude-sonnet-4-6', 'claude')})` },
      { id: 'claude-3-7-sonnet', label: `claude-3-7-sonnet (${formatModelPriceTag('claude-3-7-sonnet', 'claude')})` },
      { id: 'claude-3-5-sonnet', label: `claude-3-5-sonnet (${formatModelPriceTag('claude-3-5-sonnet', 'claude')})` },
    ];
  }

  if (results.ollama.length === 0) {
    results.ollama = [
      { id: 'glm-5.3-flash:cloud', label: 'glm-5.3-flash:cloud (☁️ Cloud • 321B • Brezplačno)' },
      { id: 'kimi-k3:cloud', label: 'kimi-k3:cloud (☁️ Cloud • 2.81T • Brezplačno)' },
      { id: 'deepseek-v4-flash:cloud', label: 'deepseek-v4-flash:cloud (☁️ Cloud • 304B • Brezplačno)' },
      { id: 'glm-5.3:cloud', label: 'glm-5.3:cloud (☁️ Cloud • 753B • Brezplačno)' },
      { id: 'ornith-1.5:9b', label: 'ornith-1.5:9b (🖥️ Lokalno • 9.0B • Brezplačno)' },
      { id: 'llama-3.3:70b', label: 'llama-3.3:70b (🖥️ Lokalno Meta Llama • Brezplačno)' },
      { id: 'llama-4-scout:cloud', label: 'llama-4-scout:cloud (☁️ Cloud Meta 2026 • Brezplačno)' },
    ];
  }

  return NextResponse.json({ models: results });
}
