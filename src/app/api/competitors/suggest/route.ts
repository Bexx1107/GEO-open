import { NextRequest, NextResponse } from 'next/server';
import { DataStore } from '@/lib/db/store';
import { getTopCompetitorSuggestions, inferIndustry, inferCompanyName } from '@/lib/engine/brand-inference';
import { calculateCallCost } from '@/lib/engine/pricing';
import { getSessionUser } from '@/lib/auth';
import { isSafeUrlWithDns, safeFetch } from '@/lib/engine/crawler';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return NextResponse.json({ error: 'Zahtevana je prijava' }, { status: 401 });
    }
    const spendCheck = await DataStore.canUserSpend(user.id);
    if (!spendCheck.allowed) {
      return NextResponse.json(
        { error: 'QUOTA_EXCEEDED', message: 'Porabili ste vse kredite. Dokupite kredite ali počakajte na obnovo paketa.' },
        { status: 402 }
      );
    }

    const { domain = '', brandName = '', industry = '', location = 'Slovenija' } = await req.json();

    const rawInput = typeof domain === 'string' ? domain.trim() : '';
    const cleanDomain = rawInput.replace(/^(?:https?:\/\/)+/i, '').trim();
    const cleanBrand = brandName || inferCompanyName(cleanDomain);
    const cleanIndustry = industry || inferIndustry(cleanDomain, cleanBrand);

    const normalizedUrl = rawInput
      ? (/^[a-z][a-z0-9+.-]*:\/\//i.test(rawInput)
          ? rawInput.replace(/^(?:https?:\/\/)+/i, (m) => m.slice(0, m.indexOf('://') + 3))
          : `https://${rawInput}`)
      : '';

    let canCrawlTarget = false;
    if (normalizedUrl) {
      const ssrfCheck = await isSafeUrlWithDns(normalizedUrl);
      if (ssrfCheck.code === 'SSRF_BLOCKED') {
        return NextResponse.json(
          { error: ssrfCheck.reason || 'Dostop do tega naslova je varnostno blokiran (SSRF).' },
          { status: 400 }
        );
      }
      canCrawlTarget = ssrfCheck.safe;
    }

    // Fast live page crawl to extract true website context (title, meta description, H1)
    let fetchedTitle = '';
    let fetchedDescription = '';
    let fetchedOgTitle = '';
    let fetchedH1 = '';
    let pageContext = '';

    const targetUrl = normalizedUrl;

    if (canCrawlTarget && targetUrl) {
    try {
      const pageRes = await safeFetch(targetUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'sl-SI,sl;q=0.9,en-GB;q=0.8,en;q=0.7',
        },
        signal: AbortSignal.timeout(4500),
      });

      const ct = (pageRes.headers.get('content-type') || '').toLowerCase();
      if (pageRes.ok && (!ct || ct.includes('html') || ct.includes('text/'))) {
        const html = (await pageRes.text()).slice(0, 250_000);

        const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
        if (titleMatch) {
          fetchedTitle = titleMatch[1].replace(/&amp;/g, '&').replace(/&#039;/g, "'").replace(/&quot;/g, '"').trim();
        }

        const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i);
        if (descMatch) {
          fetchedDescription = descMatch[1].replace(/&amp;/g, '&').replace(/&#039;/g, "'").replace(/&quot;/g, '"').trim();
        }

        const ogTitleMatch = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i);
        if (ogTitleMatch) {
          fetchedOgTitle = ogTitleMatch[1].replace(/&amp;/g, '&').replace(/&#039;/g, "'").replace(/&quot;/g, '"').trim();
        }

        const ogDescMatch = html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i);
        if (!fetchedDescription && ogDescMatch) {
          fetchedDescription = ogDescMatch[1].replace(/&amp;/g, '&').replace(/&#039;/g, "'").replace(/&quot;/g, '"').trim();
        }

        const h1Matches = [...html.matchAll(/<h1[^>]*>([^<]+)<\/h1>/gi)].map((m) => m[1].replace(/<[^>]+>/g, '').trim()).filter(Boolean).slice(0, 3);
        if (h1Matches.length > 0) {
          fetchedH1 = h1Matches.join(' | ');
        }

        const parts: string[] = [];
        if (fetchedTitle) parts.push(`Page Title: "${fetchedTitle}"`);
        if (fetchedOgTitle && fetchedOgTitle !== fetchedTitle) parts.push(`OG Title: "${fetchedOgTitle}"`);
        if (fetchedDescription) parts.push(`Meta Description: "${fetchedDescription}"`);
        if (fetchedH1) parts.push(`H1 Headings: "${fetchedH1}"`);
        pageContext = parts.join('\n');
      } else {
        try { await pageRes.body?.cancel(); } catch {}
      }
    } catch (crawlErr) {
      console.warn('Fast page metadata crawl failed or timed out:', crawlErr);
    }
    }

    const settings = await DataStore.getSettings();
    const geminiKey = settings?.geminiApiKey || process.env.GEMINI_API_KEY;
    const openaiKey = settings?.openaiApiKey || process.env.OPENAI_API_KEY;
    const anthropicKey = settings?.anthropicApiKey || process.env.ANTHROPIC_API_KEY;

    // Helper to sanitize competitor list
    const sanitizeList = (list: any[]): string[] => {
      if (!Array.isArray(list)) return [];
      const brandTokens = [
        cleanBrand.toLowerCase().trim(),
        cleanDomain.toLowerCase().replace(/\.[a-z]{2,}$/i, '').trim(),
      ].filter(Boolean);

      return list
        .filter((c: any) => typeof c === 'string' && c.trim().length > 1)
        .map((c: string) => c.trim())
        .filter((c: string) => {
          const cLow = c.toLowerCase();
          return !brandTokens.some((tok) => cLow === tok || (tok.length > 3 && cLow.includes(tok)));
        });
    };

    // Helper to record spending & API call telemetry
    const recordCompSpend = (engine: string, model: string, tokensIn: number, tokensOut: number, latencyMs?: number) => {
      const costUsd = calculateCallCost(engine, model, tokensIn, tokensOut, false);
      if (user && costUsd > 0) {
        void DataStore.recordUserSpend(user.id, costUsd, 'competitor_suggest', { brandName: cleanBrand });
      }
      void DataStore.recordSpend({
        id: `sp_comp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        auditId: 'competitor_suggest',
        timestamp: new Date().toISOString(),
        brandName: cleanBrand,
        targetUrl: cleanDomain,
        isSimulation: false,
        totalCostUsd: costUsd,
        totalTokensIn: tokensIn,
        totalTokensOut: tokensOut,
        breakdown: [
          {
            engine: 'competitor_suggest',
            model,
            queriesCount: 1,
            tokensIn,
            tokensOut,
            costUsd,
          },
        ],
      });
      const canonicalEngine = engine.toLowerCase().includes('gemini') ? 'gemini' : engine.toLowerCase().includes('claude') ? 'claude' : 'openai';
      void DataStore.recordApiCall({
        engine: canonicalEngine,
        model,
        status: 'success',
        promptText: `Competitor suggestions for ${cleanBrand} (${cleanDomain})`,
        targetDomain: cleanDomain,
        costUsd,
        tokensIn,
        tokensOut,
        latencyMs,
        userId: user?.id,
      });
    };

    // 1. Try with Gemini (Default) if available
    if (geminiKey) {
      const model = settings?.geminiModel || 'gemini-4-hydrogen';
      const startTime = Date.now();
      try {
        const prompt = `You are an expert market research analyst for ${location} and Europe.
Analyze the target company/website and return its exact industry/vertical, clean brand name, and top direct competitors.

Target Website Info:
- Domain: "${cleanDomain}"
- User-provided Brand: "${cleanBrand}"
- User-provided Industry: "${cleanIndustry && cleanIndustry !== 'Splošne Storitve & Prodaja' && cleanIndustry !== 'Splošno' ? cleanIndustry : 'Unknown'}"
- Target Location / Market: "${location}"
${pageContext ? `\nLive Crawled Website Data:\n${pageContext}\n` : ''}

CRITICAL REQUIREMENTS:
1. Examine the domain and live crawled data (title, description, headings) carefully to identify the TRUE specialized niche of this website. If it sells CBD, hemp, or cannabis products, the industry MUST be "CBD & Konopljini Izdelki", NOT generic retail like "Splošne Storitve & Prodaja".
2. Identify 4 to 6 REAL, ACTIVE, DIRECT competitor companies or brands in ${location} or the European market that sell directly equivalent products/services.
   - For a CBD/hemp shop, name real CBD shops (e.g. Hemptouch, CBD.si, Konoplja.si, Kanabi, Canatura, Hempika). NEVER suggest generic department stores like Mimovrste or Big Bang unless it is genuinely a department store.
   - Do NOT include "${cleanBrand}" in the competitor list.
3. Return ONLY a valid JSON object matching this exact format with NO markdown wrapping or prose:
{
  "brand": "Clean Official Brand Name",
  "industry": "Specific Industry in Slovenian (or language of target market)",
  "competitors": ["Competitor 1", "Competitor 2", "Competitor 3", "Competitor 4"]
}`;

        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              maxOutputTokens: 1000,
              temperature: 0.1,
              responseMimeType: 'application/json',
              thinkingConfig: { thinkingBudget: 0 },
            },
          }),
          signal: AbortSignal.timeout(7000),
        });

        if (res.ok) {
          const data = await res.json();
          const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
          const match = rawText.match(/\{[\s\S]*\}/) || rawText.match(/\[[\s\S]*\]/);
          if (match) {
            const parsed = JSON.parse(match[0]);
            let competitorsRaw: any[] = [];
            let detectedBrand = cleanBrand;
            let detectedIndustry = cleanIndustry;

            if (Array.isArray(parsed)) {
              competitorsRaw = parsed;
            } else if (parsed && typeof parsed === 'object') {
              if (Array.isArray(parsed.competitors)) competitorsRaw = parsed.competitors;
              if (parsed.brand && typeof parsed.brand === 'string') detectedBrand = parsed.brand.trim();
              if (parsed.industry && typeof parsed.industry === 'string') detectedIndustry = parsed.industry.trim();
            }

            const cleaned = sanitizeList(competitorsRaw);
            if (cleaned.length >= 2) {
              const tokensIn = data.usageMetadata?.promptTokenCount || 250;
              const tokensOut = ((data.usageMetadata?.candidatesTokenCount || 0) + (data.usageMetadata?.thoughtsTokenCount || 0)) || 50;
              recordCompSpend('gemini', model, tokensIn, tokensOut, Date.now() - startTime);
              return NextResponse.json({
                brand: detectedBrand,
                competitors: cleaned.slice(0, 6),
                source: 'ai',
                modelUsed: model,
                detectedIndustry,
                crawled: Boolean(pageContext),
              });
            }
          }
        } else {
          void DataStore.recordApiCall({
            engine: 'gemini',
            model,
            status: 'failed',
            errorMessage: `HTTP ${res.status}: ${res.statusText}`,
            promptText: `Competitor suggestions for ${cleanBrand} (${cleanDomain})`,
            targetDomain: cleanDomain,
            latencyMs: Date.now() - startTime,
            userId: user?.id,
          });
        }
      } catch (err: any) {
        console.warn('AI competitor generation via Gemini failed, falling back:', err);
        void DataStore.recordApiCall({
          engine: 'gemini',
          model,
          status: 'failed',
          errorMessage: err?.message || String(err),
          promptText: `Competitor suggestions for ${cleanBrand} (${cleanDomain})`,
          targetDomain: cleanDomain,
          latencyMs: Date.now() - startTime,
          userId: user?.id,
        });
      }
    }

    // 2. Try with OpenAI
    if (openaiKey) {
      // Use gpt-4o-mini for instant, reliable suggestions, avoiding slow/expensive reasoning models
      const configuredModel = settings?.openaiModel || 'gpt-4o-mini';
      const isReasoning = configuredModel.includes('luna') || configuredModel.startsWith('o1') || configuredModel.startsWith('o3');
      const model = isReasoning ? 'gpt-4o-mini' : configuredModel;
      const startTime = Date.now();
      try {
        const prompt = `You are an expert market research analyst for ${location} and Europe.
Analyze the target company/website and return its exact industry/vertical, clean brand name, and top direct competitors.

Target Website Info:
- Domain: "${cleanDomain}"
- User-provided Brand: "${cleanBrand}"
- User-provided Industry: "${cleanIndustry && cleanIndustry !== 'Splošne Storitve & Prodaja' && cleanIndustry !== 'Splošno' ? cleanIndustry : 'Unknown'}"
- Location: "${location}"
${pageContext ? `\nLive Crawled Website Data:\n${pageContext}\n` : ''}

Requirements:
1. Examine domain and crawled data to identify the TRUE specialized niche (e.g. if it sells CBD, industry MUST be "CBD & Konopljini Izdelki", not generic retail).
2. Identify 4 to 6 REAL, ACTIVE, DIRECT competitor brands in ${location} or Europe. Never suggest generic department stores unless it is a department store.
3. Return ONLY a valid JSON object matching:
{"brand": "Clean Brand", "industry": "Specific Industry in Slovenian", "competitors": ["Comp 1", "Comp 2", "Comp 3", "Comp 4"]}`;

        const reqBody: any = {
          model,
          messages: [{ role: 'user', content: prompt }],
          max_completion_tokens: 1000,
          response_format: { type: 'json_object' },
        };
        if (!model.includes('luna') && !model.startsWith('o1') && !model.startsWith('o3')) {
          reqBody.temperature = 0.1;
        }

        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${openaiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(reqBody),
          signal: AbortSignal.timeout(7000),
        });

        if (res.ok) {
          const data = await res.json();
          const rawText = data.choices?.[0]?.message?.content || '';
          const match = rawText.match(/\{[\s\S]*\}/) || rawText.match(/\[[\s\S]*\]/);
          if (match) {
            const parsed = JSON.parse(match[0]);
            let competitorsRaw: any[] = [];
            let detectedBrand = cleanBrand;
            let detectedIndustry = cleanIndustry;

            if (Array.isArray(parsed)) {
              competitorsRaw = parsed;
            } else if (parsed && typeof parsed === 'object') {
              if (Array.isArray(parsed.competitors)) competitorsRaw = parsed.competitors;
              if (parsed.brand && typeof parsed.brand === 'string') detectedBrand = parsed.brand.trim();
              if (parsed.industry && typeof parsed.industry === 'string') detectedIndustry = parsed.industry.trim();
            }

            const cleaned = sanitizeList(competitorsRaw);
            if (cleaned.length >= 2) {
              const tokensIn = data.usage?.prompt_tokens || 250;
              const tokensOut = data.usage?.completion_tokens || 50;
              recordCompSpend('chatgpt', model, tokensIn, tokensOut, Date.now() - startTime);
              return NextResponse.json({
                brand: detectedBrand,
                competitors: cleaned.slice(0, 6),
                source: 'ai',
                modelUsed: model,
                detectedIndustry,
                crawled: Boolean(pageContext),
              });
            }
          }
        } else {
          void DataStore.recordApiCall({
            engine: 'openai',
            model,
            status: 'failed',
            errorMessage: `HTTP ${res.status}: ${res.statusText}`,
            promptText: `Competitor suggestions for ${cleanBrand} (${cleanDomain})`,
            targetDomain: cleanDomain,
            latencyMs: Date.now() - startTime,
            userId: user?.id,
          });
        }
      } catch (err: any) {
        console.warn('AI competitor generation via OpenAI failed, falling back:', err);
        void DataStore.recordApiCall({
          engine: 'openai',
          model,
          status: 'failed',
          errorMessage: err?.message || String(err),
          promptText: `Competitor suggestions for ${cleanBrand} (${cleanDomain})`,
          targetDomain: cleanDomain,
          latencyMs: Date.now() - startTime,
          userId: user?.id,
        });
      }
    }

    // 3. Try with Claude
    if (anthropicKey) {
      const model = settings?.anthropicModel || 'claude-sonnet-5';
      const startTime = Date.now();
      try {
        const prompt = `Identify top 4 to 6 real, direct, active competitor brands in ${location} for "${cleanBrand}" (${cleanDomain}).
${pageContext ? `Live Website Info:\n${pageContext}\n` : ''}
Return ONLY a JSON object: {"brand": "...", "industry": "Specific Industry in Slovenian", "competitors": ["Comp 1", "Comp 2", "Comp 3", "Comp 4"]}. No other text.`;

        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'x-api-key': anthropicKey,
            'anthropic-version': '2023-06-01',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model,
            max_tokens: 300,
            messages: [{ role: 'user', content: prompt }],
          }),
          signal: AbortSignal.timeout(7000),
        });

        if (res.ok) {
          const data = await res.json();
          const rawText = data.content?.[0]?.text || '';
          const match = rawText.match(/\{[\s\S]*\}/) || rawText.match(/\[[\s\S]*\]/);
          if (match) {
            const parsed = JSON.parse(match[0]);
            let competitorsRaw: any[] = [];
            let detectedBrand = cleanBrand;
            let detectedIndustry = cleanIndustry;

            if (Array.isArray(parsed)) {
              competitorsRaw = parsed;
            } else if (parsed && typeof parsed === 'object') {
              if (Array.isArray(parsed.competitors)) competitorsRaw = parsed.competitors;
              if (parsed.brand && typeof parsed.brand === 'string') detectedBrand = parsed.brand.trim();
              if (parsed.industry && typeof parsed.industry === 'string') detectedIndustry = parsed.industry.trim();
            }

            const cleaned = sanitizeList(competitorsRaw);
            if (cleaned.length >= 2) {
              const tokensIn = data.usage?.input_tokens || 250;
              const tokensOut = data.usage?.output_tokens || 50;
              recordCompSpend('claude', model, tokensIn, tokensOut, Date.now() - startTime);
              return NextResponse.json({
                brand: detectedBrand,
                competitors: cleaned.slice(0, 6),
                source: 'ai',
                modelUsed: model,
                detectedIndustry,
                crawled: Boolean(pageContext),
              });
            }
          }
        } else {
          void DataStore.recordApiCall({
            engine: 'claude',
            model,
            status: 'failed',
            errorMessage: `HTTP ${res.status}: ${res.statusText}`,
            promptText: `Competitor suggestions for ${cleanBrand} (${cleanDomain})`,
            targetDomain: cleanDomain,
            latencyMs: Date.now() - startTime,
            userId: user?.id,
          });
        }
      } catch (err: any) {
        console.warn('AI competitor generation via Claude failed, falling back:', err);
        void DataStore.recordApiCall({
          engine: 'claude',
          model,
          status: 'failed',
          errorMessage: err?.message || String(err),
          promptText: `Competitor suggestions for ${cleanBrand} (${cleanDomain})`,
          targetDomain: cleanDomain,
          latencyMs: Date.now() - startTime,
          userId: user?.id,
        });
      }
    }

    // 4. Fallback to upgraded deterministic heuristics using live page context
    const combinedContext = `${cleanDomain} ${cleanBrand} ${fetchedTitle} ${fetchedDescription}`;
    const effectiveIndustry = inferIndustry(combinedContext, cleanBrand);
    const heuristicComps = getTopCompetitorSuggestions(cleanDomain, effectiveIndustry, cleanBrand);
    return NextResponse.json({
      brand: cleanBrand,
      competitors: heuristicComps.slice(0, 6),
      source: 'heuristic',
      detectedIndustry: effectiveIndustry,
      crawled: Boolean(pageContext),
    });
  } catch (err: any) {
    console.error('[API Error]', err);
    return NextResponse.json({ error: 'Failed to suggest competitors' }, { status: 500 });
  }
}
