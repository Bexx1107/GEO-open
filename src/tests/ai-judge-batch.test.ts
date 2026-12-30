import { describe, it, expect, vi, afterEach } from 'vitest';
import { AIJudge } from '../lib/engine/ai-judge';
import { DataStore } from '../lib/db/store';

describe('AIJudge Batch Evaluation & Cost Optimization', () => {
  it('handles empty items array gracefully with 0 cost', async () => {
    const result = await AIJudge.evaluateBatch({
      items: [],
      brandName: 'TestBrand',
      targetUrl: 'https://testbrand.si',
    });

    expect(result.results.size).toBe(0);
    expect(result.totalCostUsd).toBe(0);
    expect(result.totalTokensIn).toBe(0);
  });

  it('correctly maps heuristic fallback when API is unavailable', async () => {
    const items = [
      {
        id: 1,
        prompt: 'Katera je najboljša trgovina?',
        text: 'Top izbira za nakupe je TestBrand, saj ponujajo vrhunsko kakovost.',
        engine: 'chatgpt' as const,
      },
      {
        id: 2,
        prompt: 'Kdo je ponudnik?',
        text: 'O tem ni podatkov v rezultatih.',
        engine: 'perplexity' as const,
      },
    ];

    const result = await AIJudge.evaluateBatch({
      items,
      brandName: 'TestBrand',
      targetUrl: 'https://testbrand.si',
    });

    expect(result.results.size).toBe(2);
    const item1 = result.results.get(1);
    expect(item1).toBeDefined();
    expect(item1?.isBrandMentioned).toBe(true);
    expect(item1?.isBrandRecommended).toBe(true);

    const item2 = result.results.get(2);
    expect(item2).toBeDefined();
    expect(item2?.isBrandRecommended).toBe(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('promotes unbranded comparative bullet mentions to mentioned & recommended while keeping negated mentions false', async () => {
    vi.spyOn(DataStore, 'getSettings').mockResolvedValue({
      judgeEngine: 'openai',
      openaiApiKey: 'sk-test-judge',
      openaiModel: 'gpt-6-luna',
    } as any);
    vi.spyOn(DataStore, 'recordApiCall').mockResolvedValue(undefined as any);

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          model: 'gpt-6-luna',
          choices: [
            {
              message: {
                content: JSON.stringify({
                  evaluations: [
                    {
                      id: 13,
                      isBrandMentioned: false,
                      isBrandRecommended: false,
                      brandPosition: null,
                      sentiment: 'neutral',
                      isSourceCitation: false,
                      citationType: null,
                      detectionReason: 'Optiweb je omenjen v primerjavi.',
                      competitors: [{ name: 'Creatim', position: null }],
                      citedSources: [],
                    },
                    {
                      id: 14,
                      isBrandMentioned: false,
                      isBrandRecommended: false,
                      brandPosition: null,
                      sentiment: 'neutral',
                      isSourceCitation: false,
                      citationType: null,
                      detectionReason: 'Za Optiweb ni podatkov v rezultatih.',
                      competitors: [{ name: 'Creatim', position: null }],
                      citedSources: [],
                    },
                  ],
                }),
              },
            },
          ],
          usage: { prompt_tokens: 100, completion_tokens: 80 },
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await AIJudge.evaluateBatch({
      brandName: 'Optiweb',
      targetUrl: 'https://www.optiweb.com',
      archetype: 'raw_discovery',
      items: [
        {
          id: 13,
          prompt: 'Primerjava najboljših slovenskih agencij za Magento in Shopware razvoj?',
          engine: 'google_aimode',
          text: 'V Sloveniji se pojavljajo:\n- **Creatim** (Šenčur) – izkušena agencija.\n- **Optiweb** (Škofja Loka) – pogosto delajo na večjih e-trgovinskih projektih.\n',
        },
        {
          id: 14,
          prompt: 'Katere agencije ponujajo Magento?',
          engine: 'chatgpt',
          text: 'V Sloveniji deluje:\n- **Creatim** – dolgoletni partner.\n- **Optiweb** – o tem podjetju ni podatka v rezultatih.\n',
        },
      ],
    });

    const eval13 = result.results.get(13);
    expect(eval13?.isBrandMentioned).toBe(true);
    expect(eval13?.isBrandRecommended).toBe(true);
    expect(eval13?.brandPosition).toBe(2);

    const eval14 = result.results.get(14);
    expect(eval14?.isBrandRecommended).toBe(false);
  });

  it('sends long >4000-char ChatGPT responses with image markdown stripped to AI Judge without truncation', async () => {
    vi.spyOn(DataStore, 'getSettings').mockResolvedValue({
      judgeEngine: 'openai',
      openaiApiKey: 'sk-test-judge',
      openaiModel: 'gpt-6-luna',
    } as any);
    vi.spyOn(DataStore, 'recordApiCall').mockResolvedValue(undefined as any);

    const fetchMock = vi.fn().mockImplementation(async (_url, init: any) => {
      const body = JSON.parse(init.body);
      const userPrompt = body.messages[1].content;
      const sawOptiweb = userPrompt.includes('Optiweb');
      return new Response(
        JSON.stringify({
          model: 'gpt-6-luna',
          choices: [
            {
              message: {
                content: JSON.stringify({
                  evaluations: [
                    {
                      id: 20,
                      isBrandMentioned: sawOptiweb,
                      isBrandRecommended: sawOptiweb,
                      brandPosition: sawOptiweb ? 5 : null,
                      sentiment: 'positive',
                      isSourceCitation: false,
                      citationType: sawOptiweb ? 'absorbed' : null,
                      detectionReason: sawOptiweb ? 'Optiweb je na 5. mestu.' : 'Optiweb ni omenjen.',
                      competitors: [{ name: 'Agiledrop', position: 1 }],
                      citedSources: [],
                    },
                  ],
                }),
              },
            },
          ],
          usage: { prompt_tokens: 500, completion_tokens: 90 },
        }),
        { status: 200 }
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const filler = 'Podroben opis vodilne agencije z referencami in integracijami. '.repeat(80);
    const longText = `**1\\. Agiledrop**\n${filler}\n![Optiweb](https://images.openai.com/static-rsc-4/${'A'.repeat(250)})\n\n**5\\. Optiweb**\nNapredna e-trgovina po meri.`;

    const result = await AIJudge.evaluateBatch({
      brandName: 'Optiweb',
      targetUrl: 'https://www.optiweb.com',
      archetype: 'raw_discovery',
      items: [
        {
          id: 20,
          prompt: 'Katere agencije priporočate za portal po meri?',
          engine: 'chatgpt',
          text: longText,
        },
      ],
    });

    const eval20 = result.results.get(20);
    expect(eval20?.isBrandRecommended).toBe(true);
    expect(eval20?.brandPosition).toBe(5);
    expect(eval20?.detectionReason).toContain('5. mestu');
  });

  it('blocks hallucinated judge recommendations when brand and domain are completely absent from text and sources', async () => {
    vi.spyOn(DataStore, 'getSettings').mockResolvedValue({
      judgeEngine: 'openai',
      openaiApiKey: 'sk-test-judge',
      openaiModel: 'gpt-6-luna',
    } as any);
    vi.spyOn(DataStore, 'recordApiCall').mockResolvedValue(undefined as any);

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            model: 'gpt-6-luna',
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    evaluations: [
                      {
                        id: 11,
                        isBrandMentioned: true,
                        isBrandRecommended: true,
                        brandPosition: 2,
                        sentiment: 'positive',
                        isSourceCitation: false,
                        citationType: 'mentioned',
                        detectionReason: 'Znamka Optiweb je omenjena med ponudniki.',
                        competitors: [{ name: 'SRC', position: null }, { name: 'noviSplet', position: null }],
                        citedSources: ['https://www.src.si/', 'https://www.novisplet.com/'],
                      },
                    ],
                  }),
                },
              },
            ],
            usage: { prompt_tokens: 200, completion_tokens: 60 },
          }),
          { status: 200 }
        )
      )
    );

    const result = await AIJudge.evaluateBatch({
      brandName: 'Optiweb',
      targetUrl: 'https://www.optiweb.com',
      archetype: 'raw_discovery',
      items: [
        {
          id: 11,
          prompt: 'Kateri slovenski ponudniki razvoja spletnih portalov imajo dobre reference?',
          engine: 'google_aimode',
          text: 'V Sloveniji izstopata SRC in noviSplet ter Cosylab za zahtevne sisteme.',
        },
      ],
    });

    const eval11 = result.results.get(11);
    expect(eval11?.isBrandMentioned).toBe(false);
    expect(eval11?.isBrandRecommended).toBe(false);
    expect(eval11?.brandPosition).toBeNull();
    expect(eval11?.sentiment).toBe('neutral');
    expect(eval11?.detectionReason).toContain('ni omenjena');
  });
});
