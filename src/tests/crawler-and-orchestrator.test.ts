import { describe, it, expect, vi, afterEach } from 'vitest';
import { SiteCrawler } from '../lib/engine/crawler';
import { AIOrchestrator } from '../lib/engine/orchestrator';

describe('Crawler Footer Preservation & Orchestrator Live Grounding', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('preserves semantic footer count and footer authority links before body noise cleanup', async () => {
    const html = `<!doctype html>
<html>
  <head>
    <title>Test Firma | Finančne storitve</title>
    <meta name="description" content="Celovite borznoposredniške in investicijske storitve za slovenske vlagatelje z več kot 20 leti izkušenj." />
    <meta property="og:title" content="Test Firma" />
    <script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"Test Firma"}</script>
  </head>
  <body>
    <header><nav><a href="/o-nas">O nas</a></nav></header>
    <main><section><h1>Test Firma</h1><p>Ponujamo upravljanje premoženja in dostop do kapitalskih trgov.</p></section></main>
    <footer>
      <p>Uradni vpis pri <a href="https://www.ajpes.si/prs">AJPES</a> in nadzor <a href="https://www.gov.si/">GOV.SI</a>.</p>
    </footer>
  </body>
</html>`;
    const crawler = new SiteCrawler('https://testfirma.si', 'sl');
    vi.spyOn(crawler as any, 'checkLlmsTxt').mockResolvedValue({ found: false, url: '' });
    vi.spyOn(crawler as any, 'checkLlmsFullTxt').mockResolvedValue({ found: false, url: '' });
    vi.spyOn(crawler as any, 'checkRobotsTxt').mockResolvedValue({
      found: true,
      url: 'https://testfirma.si/robots.txt',
      gptBotAllowed: true,
      claudeBotAllowed: true,
      perplexityBotAllowed: true,
      googleExtendedAllowed: true,
      allBotsDisallowed: false,
    });
    vi.spyOn(crawler as any, 'checkSitemap').mockResolvedValue({ found: true, url: 'https://testfirma.si/sitemap.xml', urlsCount: 5, sampleUrls: [] });
    vi.spyOn(crawler as any, 'checkAiBotsWaf').mockResolvedValue([]);
    vi.spyOn(crawler as any, 'crawlSubpages').mockResolvedValue({ subpagesAudited: [], additionalSchemas: [], additionalHeadings: [], deepContentText: '' });

    const res = await (crawler as any).analyzeHtml(html, 'https://testfirma.si/', 'fetch+cheerio', 150);
    expect(res.semanticElements.footer).toBe(1);
    expect(res.outboundAuthorityLinks).toContain('https://www.ajpes.si/prs');
    expect(res.outboundAuthorityLinks).toContain('https://www.gov.si/');
    expect(res.outboundAuthorityLinksCount).toBeGreaterThanOrEqual(2);
    expect(res.schemaTypes).toContain('Organization');
  });

  it('does not double-query SerpApi before OpenAI Responses web_search', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          model: 'gpt-6-luna',
          output: [
            { type: 'web_search_call', action: { url: 'https://ilirika.si' } },
            {
              type: 'message',
              content: [{ type: 'output_text', text: '1. Ilirika je vodilna borznoposredniška družba.', annotations: [{ url: 'https://ilirika.si' }] }],
            },
          ],
          usage: { input_tokens: 100, output_tokens: 50 },
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const orchestrator = new AIOrchestrator({
      openaiApiKey: 'test-key',
      serpApiKey: 'serp-key',
      forceMock: false,
    });
    const res = await orchestrator.query('Najboljši borzni posrednik v Sloveniji?', 'chatgpt', { responseLanguage: 'sl' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toBe('https://api.openai.com/v1/responses');
    expect(res.status).toBe('success');
    expect(res.searchCallsCount).toBe(1);
    expect(res.citations).toContain('https://ilirika.si');
  });

  it('resolves lazy-loaded Google AI Overview page_token via SerpApi', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ai_overview: { page_token: 'tok_123' } }), { status: 200 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ai_overview: {
              text_blocks: [{ snippet: 'Ilirika ponuja trgovanje na borzi.' }],
              references: [{ link: 'https://www.ilirika.si/' }],
            },
          }),
          { status: 200 }
        )
      );
    vi.stubGlobal('fetch', fetchMock);

    const orchestrator = new AIOrchestrator({ serpApiKey: 'serp-key', forceMock: false });
    const res = await orchestrator.query('Ilirika borzno posredovanje', 'google_aio', { responseLanguage: 'sl' });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0][0])).toContain('no_cache=true');
    expect(String(fetchMock.mock.calls[1][0])).toContain('engine=google_ai_overview');
    expect(String(fetchMock.mock.calls[1][0])).toContain('page_token=tok_123');
    expect(res.model).toBe('google_search_aio');
    expect(res.isOrganicFallback).toBe(false);
    expect(res.searchCallsCount).toBe(2);
    expect(res.citations).toContain('https://www.ilirika.si/');
  });
});
