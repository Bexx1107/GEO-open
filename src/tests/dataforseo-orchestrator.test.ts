import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  AIOrchestrator,
  buildDataForSeoAuthHeader,
  stripGoogleHighlightMarkers,
} from '../lib/engine/orchestrator';
import { calculateCallCost } from '../lib/engine/pricing';

describe('DataForSEO Orchestrator & Pricing Integration', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('normalizes raw Base64, Basic prefix, and login:password credentials safely', () => {
    const pairB64 = Buffer.from('user@example.com:secret123', 'utf8').toString('base64');
    expect(buildDataForSeoAuthHeader(pairB64)).toBe(`Basic ${pairB64}`);
    expect(buildDataForSeoAuthHeader(`Basic ${pairB64}`)).toBe(`Basic ${pairB64}`);
    expect(buildDataForSeoAuthHeader('basic ' + pairB64)).toBe(`Basic ${pairB64}`);
    expect(buildDataForSeoAuthHeader('user@example.com:secret123')).toBe(`Basic ${pairB64}`);
    expect(buildDataForSeoAuthHeader('   ')).toBe('');
  });

  it('queries ChatGPT LLM Scraper with Slovenia 2705 / sl and cleans UTM parameters', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          status_code: 20000,
          status_message: 'Ok.',
          cost: 0.004,
          tasks: [
            {
              status_code: 20000,
              status_message: 'Ok.',
              cost: 0.004,
              result: [
                {
                  model: 'gpt-6',
                  markdown: '1. [Madwise](https://madwise.si/?utm_source=chatgpt.com) je odlična izbira.',
                  sources: [
                    { url: 'https://clutch.co/si/agencies?utm_source=chatgpt.com', domain: 'clutch.co' },
                  ],
                  search_results: [
                    { url: 'https://madwise.si/?utm_source=chatgpt.com', domain: 'madwise.si' },
                    { url: 'https://images.openai.com/static-rsc-4/img.png', domain: 'images.openai.com' },
                  ],
                },
              ],
            },
          ],
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const orch = new AIOrchestrator({ dataForSeoApiKey: 'dGVzdDp0ZXN0', useDataForSeo: true, forceMock: false });
    const res = await orch.query('Najboljše agencije?', 'chatgpt', { responseLanguage: 'sl' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('https://api.dataforseo.com/v3/ai_optimization/chat_gpt/llm_scraper/live/advanced');
    const body = JSON.parse(String(init?.body));
    expect(body).toEqual([
      {
        keyword: 'Najboljše agencije?',
        location_code: 2705,
        language_code: 'sl',
        force_web_search: true,
      },
    ]);

    expect(res.status).toBe('success');
    expect(res.model).toBe('dataforseo-chatgpt/gpt-6');
    expect(res.actualCostUsd).toBe(0.004);
    expect(res.text).not.toContain('utm_source=chatgpt.com');
    expect(res.citations).toContain('https://madwise.si/');
    expect(res.citations).toContain('https://clutch.co/si/agencies');
    expect(res.citations.some((c) => c.includes('images.openai.com'))).toBe(false);
  });

  it('queries Gemini LLM Scraper and strips #:~:text= citation fragments', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          status_code: 20000,
          cost: 0.004,
          tasks: [
            {
              status_code: 20000,
              cost: 0.004,
              result: [
                {
                  model: '4 Hydrogen',
                  markdown: 'DROM agency izstopa.[metropolitan.si](https://www.metropolitan.si/clanek/#:~:text=DROM)',
                  sources: [
                    { url: 'https://www.metropolitan.si/clanek/#:~:text=DROM%20agency', domain: 'www.metropolitan.si' },
                  ],
                },
              ],
            },
          ],
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const orch = new AIOrchestrator({ dataForSeoApiKey: 'dGVzdDp0ZXN0', useDataForSeo: true, forceMock: false });
    const res = await orch.query('Digitalne agencije Slovenija', 'gemini', { responseLanguage: 'sl' });

    expect(res.status).toBe('success');
    expect(res.model).toBe('dataforseo-gemini/4-hydrogen');
    expect(res.actualCostUsd).toBe(0.004);
    expect(res.text).not.toContain('#:~:text=');
    expect(res.citations).toEqual(['https://www.metropolitan.si/clanek/']);
  });

  it('handles Google AIO organic ai_overview, AI Mode fallback, and organic fallback cleanly', async () => {
    // Case A: Organic SERP returns ai_overview directly
    const fetchA = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          status_code: 20000,
          cost: 0.004,
          tasks: [
            {
              status_code: 20000,
              cost: 0.004,
              result: [
                {
                  items: [
                    {
                      type: 'ai_overview',
                      items: [
                        {
                          type: 'ai_overview_element',
                          markdown: '` [Začetek označenega besedila] Madwise [Konec označenega besedila] ` je odlična.[[1]](https://google.com/goto?url=abc)',
                        },
                      ],
                      references: [
                        { url: 'https://marketingmagazin.si/novica', domain: 'marketingmagazin.si' },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal('fetch', fetchA);

    const orch = new AIOrchestrator({ dataForSeoApiKey: 'dGVzdDp0ZXN0', useDataForSeo: true, forceMock: false });
    const resA = await orch.query('SEO agencija Ljubljana', 'google_aio', { responseLanguage: 'sl' });
    expect(fetchA).toHaveBeenCalledTimes(1);
    expect(resA.status).toBe('success');
    expect(resA.model).toBe('dataforseo-google-aio');
    expect(resA.isOrganicFallback).toBe(false);
    expect(resA.text).not.toContain('Začetek označenega besedila');
    expect(resA.text).not.toContain('google.com/goto');
    expect(resA.citations).toEqual(['https://marketingmagazin.si/novica']);

    // Case B: Organic SERP lacks ai_overview -> falls back directly to top-3 organic in 1 single fetch (no double-billed AI Mode call)
    const fetchC = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status_code: 20000,
          cost: 0.002,
          tasks: [
            {
              status_code: 20000,
              cost: 0.002,
              result: [
                {
                  items: [
                    { type: 'organic', title: 'Firma SI', description: 'Vodilni ponudnik', url: 'https://firma.si', domain: 'firma.si' },
                  ],
                },
              ],
            },
          ],
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal('fetch', fetchC);
    const resC = await orch.query('Samo organsko vprašanje 2', 'google_aio', { responseLanguage: 'sl' });
    expect(fetchC).toHaveBeenCalledTimes(1);
    expect(resC.status).toBe('success');
    expect(resC.isOrganicFallback).toBe(true);
    expect(resC.model).toBe('dataforseo-google-organic-fallback');
    expect(resC.searchCallsCount).toBe(1);
    expect(resC.actualCostUsd).toBeCloseTo(0.002, 6);
    expect(resC.citations).toEqual(['https://firma.si/']);
    expect(stripGoogleHighlightMarkers('[Start of highlighted text] Hello [End of highlighted text]')).toBe('Hello');

    // Case C: Dedicated google_aimode calls /v3/serp/google/ai_mode/live/advanced directly and respects DataForSEO toggle
    const fetchAim = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status_code: 20000,
          cost: 0.004,
          tasks: [
            {
              status_code: 20000,
              cost: 0.004,
              result: [
                {
                  items: [
                    {
                      type: 'ai_overview',
                      markdown: 'AI Mode priporoča POINT OUT.',
                      references: [{ url: 'https://pointout.si/?utm_source=google', domain: 'pointout.si' }],
                    },
                  ],
                },
              ],
            },
          ],
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal('fetch', fetchAim);
    const resAim = await orch.query('AI Mode vprašanje 1', 'google_aimode', { responseLanguage: 'sl' });
    expect(fetchAim).toHaveBeenCalledTimes(1);
    expect(String(fetchAim.mock.calls[0][0])).toContain('/serp/google/ai_mode/live/advanced');
    expect(resAim.engine).toBe('google_aimode');
    expect(resAim.model).toBe('dataforseo-google-aimode');
    expect(resAim.isOrganicFallback).toBe(false);
    expect(resAim.searchCallsCount).toBe(1);
    expect(resAim.actualCostUsd).toBeCloseTo(0.004, 6);
    expect(resAim.citations).toEqual(['https://pointout.si/']);

    const orchDisabled = new AIOrchestrator({ dataForSeoApiKey: 'dGVzdDp0ZXN0', useDataForSeo: false, forceMock: false });
    const resDisabled = await orchDisabled.query('AI Mode off', 'google_aimode', { responseLanguage: 'sl' });
    expect(resDisabled.status).toBe('missing_key');
  });

  it('automatically falls back to direct OpenAI / Gemini / SerpApi when DataForSEO fails (40200 or 500)', async () => {
    const fetchMock = vi
      .fn()
      // 1. ChatGPT DataForSEO fails with 40200 insufficient funds
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ status_code: 20000, tasks: [{ status_code: 40200, status_message: 'Payment Required.' }] }),
          { status: 402 }
        )
      )
      // 2. Fallback OpenAI succeeds
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            model: 'gpt-6-luna',
            output: [
              {
                type: 'message',
                content: [{ type: 'output_text', text: 'OpenAI fallback odgovor.', annotations: [] }],
              },
            ],
            usage: { input_tokens: 100, output_tokens: 50 },
          }),
          { status: 200 }
        )
      )
      // 3. Gemini DataForSEO HTTP 500
      .mockResolvedValueOnce(new Response('Upstream Error', { status: 500 }))
      // 4. Fallback Gemini direct succeeds
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: 'Gemini direct fallback odgovor.' }] } }],
            usageMetadata: { promptTokenCount: 80, candidatesTokenCount: 40 },
          }),
          { status: 200 }
        )
      )
      // 5. Google AIO DataForSEO fails
      .mockResolvedValueOnce(new Response('Bad Gateway', { status: 502 }))
      // 6. Fallback SerpApi succeeds
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ai_overview: { snippet: 'SerpApi fallback AIO odgovor.', references: [{ link: 'https://primer.si' }] },
          }),
          { status: 200 }
        )
      );
    vi.stubGlobal('fetch', fetchMock);

    const orch = new AIOrchestrator({
      dataForSeoApiKey: 'dGVzdDp0ZXN0',
      useDataForSeo: true,
      openaiApiKey: 'sk-test',
      geminiApiKey: 'AIzaTest',
      serpApiKey: 'serp-test',
      forceMock: false,
    });

    const cg = await orch.query('Fallback CG', 'chatgpt', { responseLanguage: 'sl' });
    expect(cg.status).toBe('success');
    expect(cg.model).toBe('gpt-6-luna');
    expect(cg.text).toContain('OpenAI fallback');

    const gm = await orch.query('Fallback Gemini', 'gemini', { responseLanguage: 'sl' });
    expect(gm.status).toBe('success');
    expect(gm.model).toBe('gemini-3.1-flash-lite');
    expect(gm.text).toContain('Gemini direct fallback');

    const ga = await orch.query('Fallback AIO', 'google_aio', { responseLanguage: 'sl' });
    expect(ga.status).toBe('success');
    expect(ga.model).toBe('google_search_aio');
    expect(ga.text).toContain('SerpApi fallback AIO');
  });

  it('prices DataForSEO calls cleanly via actualCostUsd or dataforseo-* catalog', () => {
    expect(calculateCallCost('chatgpt', 'dataforseo-chatgpt/gpt-6', 0, 500, false, 1, 0.004)).toBe(0.004);
    expect(calculateCallCost('google_aimode', 'dataforseo-google-aimode', 0, 300, false, 1, 0.004)).toBe(0.004);
    expect(calculateCallCost('gemini', 'dataforseo-gemini/4-hydrogen', 0, 400, false, 1)).toBe(0.004);
    expect(calculateCallCost('chatgpt', 'dataforseo-chatgpt', 0, 400, true, 1, 0.004)).toBe(0);
  });

  it('retries DataForSEO 40100 Internal SE Server Error as transient 502 on google_aimode', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status_code: 20000,
            tasks: [{ status_code: 40100, status_message: 'Internal SE Server Error.' }],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status_code: 20000,
            tasks: [
              {
                status_code: 20000,
                cost: 0.004,
                result: [
                  {
                    items: [
                      {
                        type: 'ai_overview',
                        text: 'Uspešen AI Mode odgovor po ponovnem poskusu.',
                        references: [{ url: 'https://geoo.si/' }],
                      },
                    ],
                  },
                ],
              },
            ],
          }),
          { status: 200 }
        )
      );
    vi.stubGlobal('fetch', fetchMock);

    const orch = new AIOrchestrator({ dataForSeoApiKey: 'dGVzdDp0ZXN0', useDataForSeo: true, forceMock: false });
    const res = await orch.query('Retry 40100 test', 'google_aimode', { responseLanguage: 'sl' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.status).toBe('success');
    expect(res.text).toContain('Uspešen AI Mode odgovor');
  });

  it('caps Perplexity concurrent calls at 2 and retries HTTP 429 cleanly', async () => {
    let inFlight = 0;
    let maxObservedInFlight = 0;
    let firstAttempt = true;

    const fetchMock = vi.fn().mockImplementation(async () => {
      inFlight++;
      maxObservedInFlight = Math.max(maxObservedInFlight, inFlight);
      await new Promise((r) => setTimeout(r, 25));
      inFlight--;

      if (firstAttempt) {
        firstAttempt = false;
        return new Response('rate limit', { status: 429, headers: { 'retry-after': '1' } });
      }
      return new Response(
        JSON.stringify({
          model: 'sonar',
          choices: [{ message: { content: 'Perplexity odgovor brez 429.' } }],
          citations: ['https://geoo.si'],
          usage: { prompt_tokens: 10, completion_tokens: 20 },
        }),
        { status: 200 }
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    const orch = new AIOrchestrator({ perplexityApiKey: 'pplx-test', forceMock: false });
    const results = await Promise.all(
      [1, 2, 3, 4, 5].map((n) => orch.query(`Perplexity batch #${n}`, 'perplexity', { responseLanguage: 'sl' }))
    );

    expect(maxObservedInFlight).toBeLessThanOrEqual(2);
    expect(results.every((r) => r.status === 'success')).toBe(true);
  }, 20_000);

  it('retries DataForSEO 40101 Internal SE Server Error on google_aio instead of bailing to 401 and honors bypassCache', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status_code: 20000,
            tasks: [{ status_code: 40101, status_message: 'Internal SE Server Error.' }],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status_code: 20000,
            tasks: [
              {
                status_code: 20000,
                cost: 0.004,
                result: [
                  {
                    items: [
                      {
                        type: 'ai_overview',
                        text: 'Prvi svež Google AIO odgovor.',
                        references: [{ url: 'https://optiweb.com/' }],
                      },
                    ],
                  },
                ],
              },
            ],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status_code: 20000,
            tasks: [
              {
                status_code: 20000,
                cost: 0.004,
                result: [
                  {
                    items: [
                      {
                        type: 'ai_overview',
                        text: 'Drugi svež Google AIO odgovor mimo predpomnilnika.',
                        references: [{ url: 'https://optiweb.com/' }],
                      },
                    ],
                  },
                ],
              },
            ],
          }),
          { status: 200 }
        )
      );
    vi.stubGlobal('fetch', fetchMock);

    const orch = new AIOrchestrator({ dataForSeoApiKey: 'dGVzdDp0ZXN0', useDataForSeo: true, forceMock: false });
    const first = await orch.query('Bypass cache test AIO', 'google_aio', { responseLanguage: 'sl', bypassCache: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(first.status).toBe('success');
    expect(first.model).toBe('dataforseo-google-aio');

    const second = await orch.query('Bypass cache test AIO', 'google_aio', { responseLanguage: 'sl', bypassCache: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(second.status).toBe('success');
    expect(second.text).toContain('Drugi svež Google AIO odgovor');
  }, 15_000);

  it('strips Google highlight markers from SerpApi Google AIO fallback responses', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('Bad Gateway', { status: 502 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ai_overview: {
              snippet: '[Začetek označenega besedila] Izberite zanesljivo agencijo. [Konec označenega besedila] Podrobnosti spodaj.',
              references: [{ link: 'https://optiweb.com' }],
            },
          }),
          { status: 200 }
        )
      );
    vi.stubGlobal('fetch', fetchMock);

    const orch = new AIOrchestrator({ dataForSeoApiKey: 'dGVzdDp0ZXN0', useDataForSeo: true, serpApiKey: 'serp-test', forceMock: false });
    const res = await orch.query('Highlight strip test AIO', 'google_aio', { responseLanguage: 'sl', bypassCache: true });
    expect(res.status).toBe('success');
    expect(res.model).toBe('google_search_aio');
    expect(res.text).not.toContain('Začetek označenega besedila');
    expect(res.text).not.toContain('Konec označenega besedila');
    expect(res.text).toContain('Izberite zanesljivo agencijo.');
  });

  it('strips noisy OpenAI static-rsc thumbnail embeds from ChatGPT responses and catches SerpApi AIO timeouts cleanly', async () => {
    const timeoutErr = Object.assign(new Error('timed out'), { name: 'TimeoutError' });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status_code: 20000,
            tasks: [
              {
                status_code: 20000,
                cost: 0.004,
                result: [
                  {
                    model: 'gpt-6',
                    markdown: '![Pieni lasipöytä | Tori](https://images.openai.com/static-rsc-4/abc123?purpose=fullsize)\n\n**1\\. Optiweb**\nOdlična izbira.',
                  },
                ],
              },
            ],
          }),
          { status: 200 }
        )
      )
      .mockRejectedValueOnce(timeoutErr)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ai_overview: { snippet: 'SerpApi odgovor po prvem timeoutu.', references: [] },
          }),
          { status: 200 }
        )
      );
    vi.stubGlobal('fetch', fetchMock);

    const orch = new AIOrchestrator({ dataForSeoApiKey: 'dGVzdDp0ZXN0', useDataForSeo: true, serpApiKey: 'serp-test', forceMock: false });
    const cg = await orch.query('Static image strip test', 'chatgpt', { responseLanguage: 'sl', bypassCache: true });
    expect(cg.status).toBe('success');
    expect(cg.text).not.toContain('images.openai.com');
    expect(cg.text).not.toContain('Pieni lasipöytä');
    expect(cg.text).toContain('**1. Optiweb**');

    const orchSerp = new AIOrchestrator({ dataForSeoApiKey: '', useDataForSeo: false, serpApiKey: 'serp-test', forceMock: false });
    const ga = await orchSerp.query('SerpApi timeout retry test', 'google_aio', { responseLanguage: 'sl', bypassCache: true });
    expect(ga.status).toBe('success');
    expect(ga.text).toContain('SerpApi odgovor po prvem timeoutu');
  });
});
