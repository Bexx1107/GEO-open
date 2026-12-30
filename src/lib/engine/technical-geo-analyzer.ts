import { CrawlResult, TechnicalGeoAudit, TechnicalAuditPillar } from '../types';

export class TechnicalGeoAnalyzer {
  static analyze(crawl: CrawlResult): TechnicalGeoAudit {
    const pillars: TechnicalAuditPillar[] = [];

    // ─── 1. AI BOT ACCESS & WAF (Weight: 20%) ───
    const probes = crawl.aiBotProbes || [];
    const robots = crawl.robotsTxt;
    let botScore = 100;
    const botFindings: string[] = [];

    // Layer 1: Authoritative robots.txt rules
    if (robots && robots.found) {
      if (robots.allBotsDisallowed) {
        botScore = Math.min(botScore, 10);
        botFindings.push('robots.txt prepoveduje dostop vsem spletnim pajkom (Disallow: /).');
      } else {
        // Distinguish Nov-2026 AI Search/Retrieval bots from model Training crawlers
        const hasSearchSpecific =
          robots.oaiSearchBotAllowed !== undefined ||
          robots.claudeSearchBotAllowed !== undefined ||
          robots.botDetails?.['OAI-SearchBot'] !== undefined;

        const oaiSearchAllowed =
          robots.oaiSearchBotAllowed ?? robots.botDetails?.['OAI-SearchBot'] ?? robots.gptBotAllowed;
        const claudeSearchAllowed =
          robots.claudeSearchBotAllowed ?? robots.botDetails?.['Claude-SearchBot'] ?? robots.claudeBotAllowed;

        if (!oaiSearchAllowed) {
          botScore -= 25;
          botFindings.push('robots.txt blokira OAI-SearchBot / OpenAI iskalni indeks.');
        } else if (!robots.gptBotAllowed) {
          if (hasSearchSpecific) {
            botScore -= 4;
            botFindings.push('GPTBot (učni pajek) je blokiran, OAI-SearchBot (ChatGPT iskanje) pa je dovoljen.');
          } else {
            botScore -= 25;
            botFindings.push('robots.txt izrecno blokira GPTBot (OpenAI).');
          }
        }

        if (!claudeSearchAllowed) {
          botScore -= 15;
          botFindings.push('robots.txt blokira Claude-SearchBot / Claude iskalni indeks.');
        } else if (!robots.claudeBotAllowed) {
          if (hasSearchSpecific) {
            botScore -= 3;
            botFindings.push('ClaudeBot (učni pajek) je blokiran, Claude-SearchBot (iskanje) pa je dovoljen.');
          } else {
            botScore -= 15;
            botFindings.push('robots.txt izrecno blokira ClaudeBot (Anthropic).');
          }
        }

        if (!robots.perplexityBotAllowed) {
          botScore -= 15;
          botFindings.push('robots.txt izrecno blokira PerplexityBot.');
        }
        if (robots.googleExtendedAllowed === false) {
          botScore -= hasSearchSpecific ? 4 : 10;
          botFindings.push('robots.txt blokira Google-Extended (Gemini učenje/ozemljitev).');
        }
        if (oaiSearchAllowed && claudeSearchAllowed && robots.perplexityBotAllowed) {
          botFindings.push('robots.txt dovoljuje dostop ključnim AI iskalnim pajkom (OAI-SearchBot, Claude-SearchBot, PerplexityBot).');
        }
      }
    } else {
      botFindings.push('robots.txt je odprt (ni restrikcij za AI modele).');
    }

    // Layer 2: Network WAF & Cloudflare verification
    if (probes.length > 0) {
      const cfBlocked = probes.filter((p) => (p.isCloudflare || p.wafType === 'cloudflare') && (p.isBlockedByWaf || !p.isAccessible));
      const genericBlocked = probes.filter((p) => !p.isCloudflare && p.wafType !== 'cloudflare' && (p.isBlockedByWaf || !p.isAccessible));

      if (cfBlocked.length > 0) {
        // If robots.txt allows bots, Cloudflare challenge on residential IP is an advisory configuration item
        const isRobotsAllowed = robots ? robots.gptBotAllowed : true;
        if (isRobotsAllowed) {
          botScore = Math.max(70, botScore - 12);
          botFindings.push(
            `Zaznan Cloudflare WAF, ki izziva neoverjene IP poizvedbe (${cfBlocked.length} pajkov). Ker robots.txt dostop dovoljuje, naročniku priporočite vklop pravila »Allow Verified Bots« v Cloudflaru.`
          );
        } else {
          botScore = Math.max(10, botScore - 25);
          botFindings.push(`Cloudflare WAF aktivno potrjuje prepoved iz robots.txt (${cfBlocked.length} pajkov).`);
        }
      }

      if (genericBlocked.length > 0) {
        botScore = Math.max(10, botScore - Math.min(30, genericBlocked.length * 15));
        genericBlocked.forEach((b) => {
          botFindings.push(`Pajek ${b.botName} je blokiran s strani strežniškega požarnega zidu (${b.diagnosticNote}).`);
        });
      }

      if (cfBlocked.length === 0 && genericBlocked.length === 0) {
        botFindings.push('Vsi uradni AI pajki (GPTBot, ClaudeBot, Perplexity, Google-Extended) imajo neoviran HTTP dostop.');
      }
    } else {
      botFindings.push('Simulacija AI pajkov ni zaznala požarnih zidov.');
    }

    botScore = Math.max(0, Math.min(100, botScore));
    const hasCfAdvisory = probes.some((p) => p.verifiedBotRuleRecommended || (p.isCloudflare && p.isBlockedByWaf));

    pillars.push({
      id: 'bot_access',
      title: 'Dostopnost za AI robote',
      weight: 0.20,
      score: botScore,
      status: botScore >= 80 ? 'pass' : botScore >= 50 ? 'warn' : 'fail',
      description: 'Ali Cloudflare, požarni zid ali robots.txt dovoljujejo branje uradnim AI iskalnikom (ChatGPT, Claude, Perplexity)?',
      findings: botFindings,
      recommendation:
        hasCfAdvisory
          ? 'V Cloudflare nadzorni plošči (Security -> Bots) vklopite možnost »Allow Verified Bots«, da uradni OpenAI in Perplexity pajki neovirano berejo sveže podatke.'
          : botScore < 80
          ? 'V robots.txt omogočite User-agent: GPTBot in v požarnem zidu sprostite dostop za AI pajke.'
          : 'Dostop za AI pajke je odličen. AI iskalniki lahko neovirano prebirajo sveže podatke s strani.',
      codeSnippet:
        botScore < 80 || hasCfAdvisory
          ? `# robots.txt priporočilo (AI iskalni & citatni pajki):
User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: GPTBot
Allow: /

User-agent: Claude-SearchBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: PerplexityBot
Allow: /

# Cloudflare navodilo:
# Security -> Bots -> Vklopite stikalo "Allow Verified Bots"`
          : undefined,
    });

    // ─── 2. INDEKSACIJA, SITEMAP & META TEMELJI (Weight: 15%) ───
    // Good SEO is good GEO: Google AI Overviews, ChatGPT Search in Perplexity se opirajo na
    // standardno indeksacijo (sitemap.xml, title/meta, OpenGraph, semantični HTML in hiter odziv strežnika).
    let indexScore = 0;
    const indexFindings: string[] = [];

    if (crawl.sitemap?.found) {
      indexScore += 30;
      indexFindings.push(`Veljaven /sitemap.xml je najden (${crawl.sitemap.urlsCount || 1} vnosov/kazal).`);
    } else {
      indexFindings.push('Datoteka /sitemap.xml ni bila najdena — iskalniki težje odkrivajo vse ključne podstrani.');
    }

    const titleLen = (crawl.pageTitle || '').trim().length;
    const metaLen = (crawl.metaDescription || '').trim().length;
    if (titleLen >= 10 && metaLen >= 50) {
      indexScore += 25;
      indexFindings.push(`Naslov strani (${titleLen} znakov) in meta opis (${metaLen} znakov) sta ustrezno izpolnjena.`);
    } else if (titleLen >= 5 || metaLen > 0) {
      indexScore += 12;
      indexFindings.push(`Pomanjkljivi meta podatki (title: ${titleLen} znakov, meta description: ${metaLen} znakov).`);
    } else {
      indexFindings.push('Manjkata <title> ali <meta name="description"> za jasno povzemanje strani.');
    }

    if (crawl.hasOpenGraph) {
      indexScore += 15;
      indexFindings.push('Oznake OpenGraph (og:title / og:description) so prisotne.');
    } else {
      indexFindings.push('Manjkajo osnovne OpenGraph (og:title, og:description) meta oznake.');
    }

    const semanticCount = crawl.semanticElements
      ? Object.values(crawl.semanticElements).reduce((a, b) => a + b, 0)
      : 0;
    if (semanticCount >= 2 && crawl.headingsCount >= 3) {
      indexScore += 15;
      indexFindings.push(`Semantična struktura HTML je urejena (${crawl.headingsCount} H1–H6 naslovov, ${semanticCount} semantičnih blokov).`);
    } else if (crawl.headingsCount >= 2 || semanticCount >= 1) {
      indexScore += 8;
      indexFindings.push(`Delna semantična struktura (${crawl.headingsCount} naslovov, ${semanticCount} semantičnih blokov; priporočamo <main> in <article>).`);
    } else {
      indexFindings.push('Šibka semantična HTML struktura (<main>, <article>, H1–H3 hierarhija).');
    }

    const ttfbMs = crawl.fetchTimeMs || 0;
    if (ttfbMs > 0 && ttfbMs <= 1200) {
      indexScore += 15;
      indexFindings.push(`Hiter strežniški odziv (${ttfbMs} ms) omogoča učinkovito zajemanje strani.`);
    } else if (ttfbMs > 1200 && ttfbMs <= 2500) {
      indexScore += 8;
      indexFindings.push(`Zmeren odziv strežnika (${ttfbMs} ms — cilj za hiter RAG zajem je pod 1200 ms).`);
    } else if (ttfbMs > 2500) {
      indexFindings.push(`Počasen začetni odziv strežnika (${ttfbMs} ms), kar znižuje zanesljivost sprotnega zajema in Core Web Vitals.`);
    } else {
      indexScore += 10;
    }

    indexScore = Math.max(0, Math.min(100, indexScore));
    const cleanOrig = (() => {
      try {
        return new URL(crawl.finalUrl || crawl.url).origin;
      } catch {
        return 'https://vasadomena.si';
      }
    })();

    pillars.push({
      id: 'crawl_indexability',
      title: 'Indeksacija, Sitemap & Hitrost',
      weight: 0.15,
      score: indexScore,
      status: indexScore >= 75 ? 'pass' : indexScore >= 45 ? 'warn' : 'fail',
      description: 'Temelji tehničnega SEO za AI iskalnike: sitemap.xml, meta oznake, OpenGraph, semantični HTML in odzivnost strežnika.',
      findings: indexFindings,
      recommendation:
        indexScore < 75
          ? 'Zagotovite veljaven /sitemap.xml, dopolnite meta opis (120–155 znakov) ter OpenGraph oznake, vsebino ovijte v <main>/<article> in poskrbite za TTFB odziv pod 1.2 s.'
          : 'Tehnični SEO in indeksacijski temelji (sitemap, meta, odzivnost) so odlično urejeni.',
      codeSnippet:
        !crawl.sitemap?.found || !crawl.hasOpenGraph
          ? `<!-- Osnovni SEO & AI Search meta podatki v <head> -->
<meta name="description" content="Kratek, natančen opis storitev in ponudbe (120-155 znakov)." />
<meta property="og:title" content="${crawl.pageTitle || 'Uradna spletna stran'}" />
<meta property="og:description" content="Preverjene storitve, pogoji in kontaktni podatki." />
<link rel="canonical" href="${crawl.finalUrl || cleanOrig}" />

# robots.txt kazalo:
Sitemap: ${cleanOrig}/sitemap.xml`
          : undefined,
    });

    // ─── 3. RAG ČISTOČA VSEBINE (Weight: 15%) ───
    const ragRatio = crawl.ragCleanRatio || 0;
    let ragScore = Math.min(100, Math.round(ragRatio * 6.5));
    if (crawl.wordCount < 200) ragScore = Math.min(ragScore, 35);
    else if (crawl.wordCount >= 500) ragScore = Math.min(100, ragScore + 20);

    const ragFindings: string[] = [];
    ragFindings.push(`Očiščeno besedilo predstavlja ${ragRatio} % celotne velikosti HTML kode (${crawl.responseSizeKb} KB).`);
    ragFindings.push(`Zaznano število besed v jedru strani: ${crawl.wordCount} besed.`);
    if (ragRatio < 8) {
      ragFindings.push('Stran ima zelo visoko razmerje odvečne kode (veliko JavaScripta, vdelanih skript ali mega-menijev), kar zmanjšuje RAG natančnost.');
    } else {
      ragFindings.push('Vsebina je dovolj zgoščena za učinkovito vektorsko vlaganje (Embedding Chunking).');
    }

    pillars.push({
      id: 'rag_purity',
      title: 'Čistoča vsebine za AI',
      weight: 0.15,
      score: ragScore,
      status: ragScore >= 75 ? 'pass' : ragScore >= 45 ? 'warn' : 'fail',
      description: 'Razmerje med koristnim besedilom in balastom kode (skripte, CSS, meniji) za AI bralnike.',
      findings: ragFindings,
      recommendation:
        ragScore < 75
          ? 'Zmanjšajte vdelane skripte v HTML-ju in ključno vsebino strani objavite v semantičnih <main> in <article> blokih.'
          : 'Besedilo je dobro strukturirano in primerno za neposredno vlaganje v RAG sisteme.',
    });

    // ─── 4. AEO & DIREKTNI ODGOVORI (Weight: 15%) ───
    const aeoScore = Math.min(100, crawl.directAnswerScore || 0);
    const aeoFindings: string[] = [];
    if (crawl.hasFaqSection) {
      aeoFindings.push('Zaznana je strukturirana FAQ sekcija z vprašanji in odgovori.');
    }
    if (crawl.qaHeadings.length > 0) {
      aeoFindings.push(`Zaznanih je ${crawl.qaHeadings.length} naslovov, zastavljenih v obliki vprašanj (npr. Kaj, Kako, Kje, Zakaj).`);
    } else {
      aeoFindings.push('Na strani ni naslovov v obliki vprašanj, kar otežuje neposredno ekstrakcijo odgovorov za AI.');
    }
    if (crawl.tablesCount > 0 || crawl.listsCount > 0) {
      aeoFindings.push(`Stran vsebuje ${crawl.tablesCount} primerjalnih tabel in ${crawl.listsCount} seznamov z alinejami.`);
    }

    pillars.push({
      id: 'aeo_structure',
      title: 'Jasni odgovori na vprašanja',
      weight: 0.15,
      score: aeoScore,
      status: aeoScore >= 70 ? 'pass' : aeoScore >= 40 ? 'warn' : 'fail',
      description: 'Prisotnost jedrnatih 40–70 besednih odgovorov pod H2/H3 naslovi za hitro sintezo v AI odgovorih.',
      findings: aeoFindings,
      recommendation:
        aeoScore < 70
          ? 'Dodajte FAQ sekcijo in pod H2 naslovi (v obliki vprašanj) takoj ponudite jasen, 2-stavčni odgovor brez marketinških puhlic.'
          : 'Odlična AEO struktura. AI iskalniki zlahka najdejo neposredne odgovore na vprašanja uporabnikov.',
    });

    // ─── 5. FAKTURNA GOSTOTA & PODATKI (Weight: 15%) ───
    const factCount = crawl.factCount || 0;
    const factDensity = crawl.factDensityRatio || 0;
    let factScore = Math.min(100, Math.round(factDensity * 12.0));
    if (factCount >= 20) factScore = Math.min(100, Math.max(factScore, 85));
    else if (factCount < 5) factScore = Math.min(factScore, 30);

    const factFindings: string[] = [];
    factFindings.push(`Zaznanih je ${factCount} konkretnih podatkov (cene, datumi, odstotki, merske enote, kontaktne številke).`);
    factFindings.push(`Gostota fakturnih podatkov: ${factDensity} dejstev na 100 besed.`);
    if (factScore < 60) {
      factFindings.push('Vsebina vsebuje premalo merljivih podatkov in preveč splošnih opisov. AI modeli dajejo prednost trdnim številkam.');
    } else {
      factFindings.push('Visoka gostota preverljivih dejstev, kar povečuje verjetnost citiranja v AI modelih.');
    }

    pillars.push({
      id: 'fact_density',
      title: 'Konkretni podatki in cene',
      weight: 0.15,
      score: factScore,
      status: factScore >= 75 ? 'pass' : factScore >= 45 ? 'warn' : 'fail',
      description: 'Gostota objektivnih podatkov (cene z DDV, garancijski roki, dimenzije, leta tradicije, specifikacije).',
      findings: factFindings,
      recommendation:
        factScore < 75
          ? 'Namesto splošnih pridevnikov (»hitro, ugodno, zanesljivo«) navedite točne številke (»dostava v 24h, 2 leti garancije, cene od 49 €«).'
          : 'Izjemna fakturna gostota. Podatki omogočajo modelom citiranje točnih dejstev.',
    });

    // ─── 6. ENTITETE & SCHEMA.ORG SAMEAS (Weight: 20%) ───
    const schemaTypes = crawl.schemaTypes || [];
    const sameAsLinks = crawl.sameAsLinks || [];
    let schemaScore = 20;

    if (schemaTypes.length > 0) schemaScore += 35;
    if (schemaTypes.some((t) => /organization|store|corporation|localbusiness/i.test(t))) schemaScore += 15;
    if (schemaTypes.some((t) => /product|faqpage|itemlist|breadcrumb/i.test(t))) schemaScore += 15;
    if (sameAsLinks.length > 0) {
      schemaScore = Math.min(100, schemaScore + Math.min(25, sameAsLinks.length * 10));
    }

    schemaScore = Math.min(100, schemaScore);

    const schemaFindings: string[] = [];
    if (schemaTypes.length > 0) {
      schemaFindings.push(`Zaznane Schema.org sheme: ${schemaTypes.join(', ')}.`);
    } else {
      schemaFindings.push('Na strani ni bilo zaznanih strukturiranih podatkov Schema.org (JSON-LD).');
    }

    if (sameAsLinks.length > 0) {
      schemaFindings.push(`Zaznane sameAs povezave na zunanje entitete (${sameAsLinks.length}): ${sameAsLinks.slice(0, 3).join(', ')}.`);
    } else {
      schemaFindings.push('V Schema.org shemi manjkajo sameAs povezave na uradne registre (AJPES, Bizi, LinkedIn, Wikipedia), kar otežuje prepoznavo pravne entitete v AI bazah znanja.');
    }

    pillars.push({
      id: 'schema_entities',
      title: 'Povezave in Schema oznake',
      weight: 0.20,
      score: schemaScore,
      status: schemaScore >= 75 ? 'pass' : schemaScore >= 45 ? 'warn' : 'fail',
      description: 'Povezovanje pravne osebe z globalnimi bazami znanja (Knowledge Graphs) preko JSON-LD sameAs.',
      findings: schemaFindings,
      recommendation:
        sameAsLinks.length === 0
          ? 'V JSON-LD shemo Organization dodajte polje sameAs s povezavami na vaš AJPES/Bizi profil, LinkedIn in Google profil podjetja.'
          : 'Entitetno povezovanje je vzpostavljeno. Modeli lažje povežejo vašo domeno z uradnim podjetjem.',
      codeSnippet:
        sameAsLinks.length === 0
          ? `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "name": "${crawl.pageTitle?.split(/[-|]/)[0]?.trim() || 'Znamka'}",
  "url": "${crawl.finalUrl}",
  "sameAs": [
    "https://www.linkedin.com/company/vase-podjetje",
    "https://www.bizi.si/vase-podjetje-d-o-o/",
    "https://sl.wikipedia.org/wiki/Vase_podjetje"
  ]
}
</script>`
          : undefined,
    });

    // Calculate overall weighted score
    let overallScore = 0;
    for (const p of pillars) {
      overallScore += p.score * p.weight;
    }
    overallScore = Math.round(Math.min(100, Math.max(0, overallScore)));

    let grade: 'A' | 'B' | 'C' | 'D' | 'F' = 'F';
    if (overallScore >= 85) grade = 'A';
    else if (overallScore >= 70) grade = 'B';
    else if (overallScore >= 55) grade = 'C';
    else if (overallScore >= 40) grade = 'D';

    return {
      overallScore,
      grade,
      pillars,
      botProbes: probes,
      ragCleanRatio: ragRatio,
      factCount,
      factDensityRatio: factDensity,
      directAnswerRatio: aeoScore,
      schemaTypes,
      sameAsLinks,
    };
  }
}
