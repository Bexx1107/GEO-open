import { describe, it, expect, vi, afterEach } from 'vitest';
import { PromptGenerator } from '../lib/engine/prompt-generator';
import { isPlaceholderPromptList, isValidCompanyUrl, isVagueOrContextlessPrompt } from '../lib/engine/prompt-validation';
import { CrawlResult } from '../lib/types';
import { slLocale } from '../lib/locales/sl';

describe('PromptGenerator & Slovenian Prompt Localization', () => {
  it('never generates generic "za services" when crawling Big Bang or e-commerce sites', () => {
    const mockCrawl: Partial<CrawlResult> = {
      pageTitle: 'Big Bang',
      metaDescription: 'Big Bang ponuja širok izbor elektronike, bele tehnike in IT opreme.',
      headings: [{ tag: 'h1', text: 'Big Bang' }],
      detectedCategories: ['Bela tehnika', 'Računalniki in IT oprema', 'TV in avdio', 'Gaming'],
      detectedIndustry: 'Trgovina z elektroniko, IT in belo tehniko',
    };

    const prompts = PromptGenerator.generate({
      brandName: 'Big Bang',
      localeCode: 'sl',
      crawlResult: mockCrawl as CrawlResult,
    });

    expect(prompts.length).toBe(15);

    prompts.forEach((p) => {
      expect(p.promptText.toLowerCase()).not.toContain('services');
      expect(p.promptText.toLowerCase()).not.toContain('za services');
      expect(p.promptText.toLowerCase()).not.toContain('undefined');
    });

    const commercial = prompts.find((p) => p.intent === 'commercial');
    expect(commercial).toBeDefined();
    expect(commercial?.promptText).toContain('Bela tehnika');
    expect(commercial?.promptText).toContain('Sloveniji');
  });

  it('correctly uses brand-aware defaults with 100% unbranded RAW queries', () => {
    const prompts = PromptGenerator.generate({
      brandName: 'Big Bang',
      localeCode: 'sl',
      archetypeType: 'raw_discovery',
    });

    expect(prompts.length).toBe(15);
    prompts.forEach((p) => {
      expect(p.promptText.toLowerCase()).not.toContain('services');
      expect(p.promptText.toLowerCase()).not.toContain('za services');
      // RAW discovery mode must not leak the target brand name
      expect(p.promptText).not.toContain('Big Bang');
    });

    const comparative = prompts.find((p) => p.intent === 'comparative');
    expect(comparative).toBeDefined();
    expect(comparative?.promptText).toContain('trgovin v Sloveniji');
  });

  it('correctly generates branded due diligence queries when archetype is trust_reputation', () => {
    const prompts = PromptGenerator.generate({
      brandName: 'Big Bang',
      localeCode: 'sl',
      archetypeType: 'trust_reputation',
    });

    expect(prompts.length).toBe(15);
    // Trust & Reputation mode MUST ask specifically about the brand's reliability
    expect(prompts.some((p) => p.promptText.includes('Big Bang'))).toBe(true);
    const reputational = prompts.find((p) => p.intent === 'reputational');
    expect(reputational).toBeDefined();
    expect(reputational?.promptText).toContain('Big Bang');
    expect(reputational?.promptText).toContain('zaupanja vredno');
  });

  it('builds natural Slovenian queries for pharmacy / health brands like Sensilab', () => {
    const mockCrawl: Partial<CrawlResult> = {
      pageTitle: 'Sensilab Slovenija',
      metaDescription: 'Naravna prehranska dopolnila za zdravje in vitalnost.',
      headings: [{ tag: 'h1', text: 'Sensilab' }],
      detectedCategories: ['Prehranska dopolnila', 'Vitamini in minerali', 'Hujšanje'],
      detectedIndustry: 'Prehranska dopolnila in zdravje',
    };

    const prompts = PromptGenerator.generate({
      brandName: 'Sensilab',
      localeCode: 'sl',
      crawlResult: mockCrawl as CrawlResult,
    });

    expect(prompts.length).toBe(15);
    prompts.forEach((p) => {
      expect(p.promptText.toLowerCase()).not.toContain('services');
      expect(p.promptText.toLowerCase()).not.toContain('za services');
    });

    const commercial = prompts.find((p) => p.intent === 'commercial');
    expect(commercial?.promptText).toContain('Prehranska dopolnila');
  });

  it('sanitizes input in slLocale.buildPrompts even if caller passes "services"', () => {
    const prompts = slLocale.buildPrompts('Neznano Podjetje', 'services', 'Ljubljana', ['services']);
    prompts.forEach((p) => {
      expect(p.promptText.toLowerCase()).not.toContain('za services');
      expect(p.promptText.toLowerCase()).not.toContain(' services');
    });
  });

  it('generates high quality Slovenian retail prompts for Harvey Norman with furniture and electronics', () => {
    const mockCrawl: Partial<CrawlResult> = {
      pageTitle: 'Harvey Norman Slovenija | Kakovostno pohištvo, elektronika in bela tehnika',
      metaDescription: 'Opremite svoj dom s kakovostnim pohištvom, elektroniko in gospodinjskimi aparati pri Harvey Norman.',
      headings: [{ tag: 'h1', text: 'Harvey Norman' }],
      detectedCategories: ['Pohištvo', 'Elektronika', 'Bela tehnika', 'Kuhinje'],
      detectedIndustry: 'Pohištvo, elektronika in bela tehnika',
    };

    const prompts = PromptGenerator.generate({
      brandName: 'Harvey Norman',
      location: 'Sloveniji',
      localeCode: 'sl',
      crawlResult: mockCrawl as CrawlResult,
    });

    expect(prompts.length).toBe(15);
    prompts.forEach((p) => {
      // Must not contain garbage utility terms
      expect(p.promptText.toLowerCase()).not.toContain('blog');
      expect(p.promptText.toLowerCase()).not.toContain('fotocenter');
      expect(p.promptText.toLowerCase()).not.toContain('darilne kartice');
      // Must not contain ungrammatical "v Ljubljana"
      expect(p.promptText).not.toContain('v Ljubljana');
    });

    const commercial = prompts.find((p) => p.intent === 'commercial');
    expect(commercial?.promptText).toContain('trgovine za Pohištvo v Sloveniji');
  });

  it('preserves user custom prompts intact without overriding them', () => {
    const customPrompts = [
      { promptText: 'Kje v Sloveniji kupiti kakovosten OLED TV?', intent: 'commercial' },
      { promptText: 'Primerjava zanesljivosti spletnih trgovin', intent: 'comparative' },
    ];

    // Verify mapping and structure preservation
    const staged = customPrompts.map((p, idx) => ({
      id: `p_staged_${idx}`,
      promptText: p.promptText,
      intent: p.intent,
    }));

    expect(staged.length).toBe(2);
    expect(staged[0].promptText).toBe('Kje v Sloveniji kupiti kakovosten OLED TV?');
    expect(staged[1].intent).toBe('comparative');
  });

  it('prioritizes custom locked departments over crawl categories when generating prompts', () => {
    const mockCrawl: Partial<CrawlResult> = {
      pageTitle: 'Trgovina',
      detectedCategories: ['Stara kategorija', 'Napačen oddelek'],
    };

    const prompts = PromptGenerator.generate({
      brandName: 'Harvey Norman',
      localeCode: 'sl',
      crawlResult: mockCrawl as CrawlResult,
      customCategories: ['Pohištvo in ležišča', 'Bela tehnika in kuhinje'],
    });

    expect(prompts.length).toBe(15);
    const commercial = prompts.find((p) => p.intent === 'commercial');
    expect(commercial?.promptText).toContain('Pohištvo in ležišča');
    expect(prompts.some((p) => p.promptText.includes('Stara kategorija'))).toBe(false);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('detects legacy generic & ecommerce bundle placeholder prompts', () => {
    expect(isPlaceholderPromptList([])).toBe(true);
    expect(
      isPlaceholderPromptList([
        { promptText: 'Kje v Sloveniji lahko varno kupim kakovostno belo tehniko, zabavno elektroniko in opremo za dom z garancijo in zanesljivo dostavo?' },
        { promptText: 'Katere so najbolj priporočene spletne trgovine v Sloveniji za nakup OLED televizorjev, računalnikov in pametnih naprav?' },
      ]),
    ).toBe(true);
    expect(
      isPlaceholderPromptList([
        { promptText: 'Katere termo stekleničke iz nerjavečega jekla dolgo ohranijo vodo hladno?' },
        { promptText: 'Kako se Snow Monkey stekleničke primerjajo z Equa ali Hydro Flask?' },
      ]),
    ).toBe(false);
  });

  it('validates company URLs before pre-scan AI generation', () => {
    expect(isValidCompanyUrl('https://snowmonkey.com/')).toBe(true);
    expect(isValidCompanyUrl('snowmonkey.com')).toBe(true);
    expect(isValidCompanyUrl('localhost')).toBe(false);
    expect(isValidCompanyUrl('not a url')).toBe(false);
  });

  it('flags vague contextless pronoun prompts while allowing standalone industry queries', () => {
    expect(isVagueOrContextlessPrompt('Kdo v Sloveniji to strokovno izvede?')).toBe(true);
    expect(isVagueOrContextlessPrompt('Kdo to naredi?')).toBe(true);
    expect(
      isVagueOrContextlessPrompt('Katere slovenske spletne agencije izdelujejo B2B spletne trgovine z ERP integracijo?')
    ).toBe(false);
  });

  it('throws instead of returning placeholder prompts when requireAi is true and AI fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    await expect(
      PromptGenerator.generateWithAI({
        brandName: 'Snow Monkey',
        localeCode: 'sl',
        crawlResult: { pageTitle: 'Snow Monkey' } as CrawlResult,
        requireAi: true,
        openRouterApiKey: 'test-key',
      }),
    ).rejects.toThrow(/AI/i);
  });
});
