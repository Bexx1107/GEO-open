import { NextRequest, NextResponse } from 'next/server';
import { SiteCrawler } from '@/lib/engine/crawler';
import { PromptGenerator } from '@/lib/engine/prompt-generator';
import { DataStore } from '@/lib/db/store';
import { getSessionUser } from '@/lib/auth';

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
    const {
      targetUrl,
      brandName,
      location: rawLocation,
      locale = 'sl',
      responseLanguage = 'sl',
      seoKeywords = [],
      archetypeType = 'raw_discovery',
      generatorEngine: reqEngine,
      generatorModel: reqModel,
      customCategories,
      promptCount,
    } = await req.json();

    // Restrict Claude and Ollama for non-admin test users
    const isRestricted = user?.role !== 'admin' && (reqEngine === 'claude' || reqEngine === 'ollama');
    const generatorEngine = isRestricted ? 'gemini' : reqEngine;
    const generatorModel = isRestricted ? 'gemini-3.6-flash' : (reqModel || 'gemini-3.6-flash');

    if (!targetUrl) {
      return NextResponse.json({ error: 'targetUrl is required' }, { status: 400 });
    }

    const cleanBrand = brandName || 'Znamka';
    const effectiveLang = (responseLanguage === 'en' || locale === 'en') ? 'en' : 'sl';
    const defaultLocation = effectiveLang === 'en' ? 'our market' : 'Sloveniji';
    const location = rawLocation?.trim() ? rawLocation.trim() : defaultLocation;
    const settings = await DataStore.getSettings();
    let crawlResult;
    try {
      const crawler = new SiteCrawler(targetUrl, effectiveLang);
      crawlResult = await crawler.crawl({
        useMock: false,
        scrapingApiKey: settings?.scrapingApiKey,
      });
    } catch (crawlErr: any) {
      console.warn('[preview/route] Crawler failed, using graceful fallback:', crawlErr?.message);
      crawlResult = {
        url: targetUrl,
        pageTitle: cleanBrand,
        metaDescription: '',
        headings: [],
        detectedIndustry: 'Splošna ponudba',
        detectedCategories: [],
        wordCount: 0,
      } as any;
    }

    let result;
    if (Array.isArray(seoKeywords) && seoKeywords.length > 0) {
      const keywordPrompts = PromptGenerator.generateFromSeoKeywords({
        keywords: seoKeywords,
        brandName: cleanBrand,
        language: effectiveLang,
      });
      result = {
        prompts: keywordPrompts,
        method: 'seo_keyword_expansion' as const,
        modelUsed: 'heuristic-seo-engine',
        industryDetected: crawlResult.detectedIndustry || 'SEO Target Keywords',
        categoriesDetected: seoKeywords.slice(0, 8),
      };
    } else {
      const validCustomCats = Array.isArray(customCategories) && customCategories.length > 0
        ? customCategories.map((c: any) => String(c).trim()).filter(Boolean)
        : undefined;

      result = await PromptGenerator.generateWithAI({
        brandName: cleanBrand,
        targetUrl,
        location,
        localeCode: effectiveLang,
        responseLanguage: effectiveLang,
        crawlResult,
        archetypeType,
        generatorEngine,
        generatorModel,
        customCategories: validCustomCats,
        promptCount: typeof promptCount === 'number' ? promptCount : 15,
        requireAi: true,
      });
    }

    const crawledCats = crawlResult.detectedCategories || [];
    const aiCats = result.categoriesDetected || [];
    const userCats = Array.isArray(customCategories) && customCategories.length > 0
      ? customCategories.map((c: any) => String(c).trim()).filter(Boolean)
      : [];
    // Prioritize user-curated categories first, then crawled, then AI
    const combinedCats = Array.from(new Set([...userCats, ...crawledCats, ...aiCats])).filter(Boolean);
    const fallbackHeadings = (crawlResult.headings || [])
      .filter((h: any) => h && (h.tag === 'h2' || h.tag === 'h3'))
      .map((h: any) => String(h.text || '').trim())
      .filter((t: string) => t.length > 3 && t.length < 60)
      .slice(0, 8);

    const categories = combinedCats.length > 0 ? combinedCats : fallbackHeadings;

    const competitorStrings = (crawlResult.suggestedCompetitors || [])
      .map((c: any) => (typeof c === 'string' ? c : c?.name))
      .filter(Boolean);

    // Record spend for Firecrawl scrape and prompt generation
    const firecrawlCost = crawlResult.fetchMethod === 'firecrawl_api' ? 0.005 : 0;
    const promptCost = (result as any).costUsd || 0;
    const totalPreviewCost = Math.round((firecrawlCost + promptCost) * 10000) / 10000;

    if (user && totalPreviewCost > 0) {
      await DataStore.recordUserSpend(user.id, totalPreviewCost, 'prompt_preview', { brandName: cleanBrand });
    }

    if (totalPreviewCost > 0 || (result as any).tokensIn) {
      const breakdownItems: import('@/lib/types').EngineSpend[] = [];
      if (firecrawlCost > 0) {
        breakdownItems.push({
          engine: 'firecrawl',
          model: 'firecrawl-v1-scrape',
          queriesCount: 1,
          tokensIn: 0,
          tokensOut: 0,
          costUsd: firecrawlCost,
        });
      }
      if (promptCost > 0 || (result as any).tokensIn) {
        breakdownItems.push({
          engine: 'prompt_generator',
          model: result.modelUsed || 'gemini-3.6-flash',
          queriesCount: 1,
          tokensIn: (result as any).tokensIn || 0,
          tokensOut: (result as any).tokensOut || 0,
          costUsd: promptCost,
        });
      }

      await DataStore.recordSpend({
        id: `sp_preview_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        auditId: 'prompt_preview',
        timestamp: new Date().toISOString(),
        brandName: cleanBrand,
        targetUrl,
        isSimulation: false,
        totalCostUsd: totalPreviewCost,
        totalTokensIn: (result as any).tokensIn || 0,
        totalTokensOut: (result as any).tokensOut || 0,
        breakdown: breakdownItems,
      });
    }

    return NextResponse.json({
      prompts: result.prompts,
      method: result.method,
      modelUsed: result.modelUsed,
      industryDetected: result.industryDetected,
      categoriesDetected: categories,
      suggestedCompetitors: competitorStrings,
      suggestedCompetitorsDetailed: crawlResult.suggestedCompetitors || [],
      crawlSummary: {
        pageTitle: crawlResult.pageTitle,
        metaDescription: crawlResult.metaDescription,
        headingsCount: crawlResult.headingsCount,
        servicesFound: categories,
        wordCount: crawlResult.wordCount,
        detectedIndustry: crawlResult.detectedIndustry || result.industryDetected,
        suggestedCompetitors: competitorStrings,
      },
    });
  } catch (err: any) {
    console.error('[API Error]', err);
    return NextResponse.json({ error: 'Napaka pri branju spletne strani' }, { status: 500 });
  }
}
