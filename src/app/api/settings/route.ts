import { NextRequest, NextResponse } from 'next/server';
import { DataStore, AppSettings } from '@/lib/db/store';
import { getSessionUser } from '@/lib/auth';
import { sanitizeText, sanitizeEmail, sanitizeUrl } from '@/lib/security/sanitizer';

export const dynamic = 'force-dynamic';

function maskKey(key?: string): string {
  if (!key || typeof key !== 'string') return '';
  const trimmed = key.trim();
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 3)}••••••••${trimmed.slice(-4)}`;
}

function isMasked(val?: string): boolean {
  return typeof val === 'string' && val.includes('••••');
}

function withMaskedFlags(settings: AppSettings) {
  const useDataForSeoActive = Boolean(settings.dataForSeoApiKey && settings.useDataForSeo !== false);
  return {
    ...settings,
    openaiApiKey: maskKey(settings.openaiApiKey),
    anthropicApiKey: maskKey(settings.anthropicApiKey),
    geminiApiKey: maskKey(settings.geminiApiKey),
    perplexityApiKey: maskKey(settings.perplexityApiKey),
    serpApiKey: maskKey(settings.serpApiKey),
    dataForSeoApiKey: maskKey(settings.dataForSeoApiKey),
    useDataForSeo: settings.useDataForSeo !== false,
    scrapingApiKey: maskKey(settings.scrapingApiKey),
    hasOpenaiApiKey: !!settings.openaiApiKey,
    hasAnthropicApiKey: !!settings.anthropicApiKey,
    hasGeminiApiKey: !!settings.geminiApiKey,
    hasPerplexityApiKey: !!settings.perplexityApiKey,
    hasSerpApiKey: !!settings.serpApiKey,
    hasDataForSeoApiKey: !!settings.dataForSeoApiKey,
    useDataForSeoActive,
    hasScrapingApiKey: !!settings.scrapingApiKey,
  };
}

/**
 * In-app BYOK settings API for GEO-open.
 * Returns masked API keys and saves updated keys, models, prompts, and branding
 * directly to the local database (encrypted via secret-box.ts when ENCRYPTION_KEY is set).
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const settings = await DataStore.getSettings();
    const userBranding = await DataStore.getUserBranding(user.id);

    const merged: AppSettings = {
      ...settings,
      agencyName: userBranding.agencyName || settings.agencyName,
      agencyLogoUrl: userBranding.agencyLogoUrl || settings.agencyLogoUrl,
      agencyWebsite: userBranding.agencyWebsite || settings.agencyWebsite,
      agencyTagline: userBranding.agencyTagline || settings.agencyTagline,
      agencyEmail: userBranding.agencyEmail || settings.agencyEmail,
    };

    return NextResponse.json({ settings: withMaskedFlags(merged), isAdmin: true });
  } catch (error) {
    console.error('[API Error]', error);
    return NextResponse.json({ error: 'Failed to get settings' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser(req);
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = (await req.json()) as AppSettings;
    const current = await DataStore.getSettings();

    const updated: AppSettings = {
      ...current,
      ...body,
      agencyName: body.agencyName !== undefined ? sanitizeText(body.agencyName, 80) : current.agencyName,
      agencyWebsite: body.agencyWebsite !== undefined ? sanitizeUrl(body.agencyWebsite, 150) : current.agencyWebsite,
      agencyTagline: body.agencyTagline !== undefined ? sanitizeText(body.agencyTagline, 150) : current.agencyTagline,
      agencyEmail: body.agencyEmail !== undefined ? (sanitizeEmail(body.agencyEmail) || sanitizeText(body.agencyEmail, 120)) : current.agencyEmail,
      customSystemPrompt: body.customSystemPrompt !== undefined ? sanitizeText(body.customSystemPrompt, 2000) : current.customSystemPrompt,
      judgeSystemPrompt: body.judgeSystemPrompt !== undefined ? sanitizeText(body.judgeSystemPrompt, 2000) : current.judgeSystemPrompt,
      openaiApiKey: isMasked(body.openaiApiKey) ? current.openaiApiKey : sanitizeText(body.openaiApiKey, 250),
      anthropicApiKey: isMasked(body.anthropicApiKey) ? current.anthropicApiKey : sanitizeText(body.anthropicApiKey, 250),
      geminiApiKey: isMasked(body.geminiApiKey) ? current.geminiApiKey : sanitizeText(body.geminiApiKey, 250),
      perplexityApiKey: isMasked(body.perplexityApiKey) ? current.perplexityApiKey : sanitizeText(body.perplexityApiKey, 250),
      serpApiKey: isMasked(body.serpApiKey) ? current.serpApiKey : sanitizeText(body.serpApiKey, 250),
      dataForSeoApiKey: isMasked(body.dataForSeoApiKey) ? current.dataForSeoApiKey : sanitizeText(body.dataForSeoApiKey, 250),
      useDataForSeo: body.useDataForSeo !== undefined ? Boolean(body.useDataForSeo) : (current.useDataForSeo !== false),
      scrapingApiKey: isMasked(body.scrapingApiKey) ? current.scrapingApiKey : sanitizeText(body.scrapingApiKey, 250),
      ollamaBaseUrl: body.ollamaBaseUrl !== undefined ? sanitizeText(body.ollamaBaseUrl, 250) : current.ollamaBaseUrl,
    };

    await DataStore.saveSettings(updated);
    return NextResponse.json({ success: true, settings: withMaskedFlags(updated), isAdmin: true });
  } catch (error) {
    console.error('[API Error]', error);
    return NextResponse.json({ error: 'Failed to save settings' }, { status: 500 });
  }
}
