import { LocaleDefinition } from './types';

export const slLocale: LocaleDefinition = {
  code: 'sl',
  name: 'Slovenija / Slovenščina',
  authorityDomains: [
    '.gov.si', 'e-uprava.gov.si', 'spot.gov.si', 'nijz.si', 'stat.si', 'surrs.si',
    'ozs.si', 'gzs.si', 'zzzs.si', 'zdravniskazbornica.si', 'ajpes.si', 'ekosklad.si',
    'urszr.gov.si', 'fu.gov.si', 'gov.si', 'evrodata.gov.si', 'psp.gov.si',
    'bizi.si', 'tis.si', 'pirs.si', 'stop-neplacniki.si',
    '.gov', '.edu', '.org', 'wikipedia.org', 'schema.org'
  ],
  hedgePhrases: [
    'ne najdem', 'ne najdem zanesljivih', 'ne najdem zanesljivih informacij',
    'ne morem najti', 'ne morem najti zanesljivih', 'nimam dovolj informacij',
    'ni dovolj informacij', 'ni mi znano', 'ni mi poznano', 'ne poznam',
    'ne poznam tega podjetja', 'ne poznam te podjetja', 'nimam podatkov',
    'podatki niso na voljo', 'ne morem potrditi', 'ne morem zagotoviti',
    'nimam specifičnih informacij', 'brez zanesljivih virov', 'brez dodatnih informacij',
    'ne najdem nobenih', 'ne najdem posebnih', 'težko reči',
    'ne morem natančno reči', 'ne morem zagotovo reči'
  ],
  falseMentionPatterns: (brand: string) => [
    new RegExp(`ne\\s+poznam\\s+${brand}`, 'i'),
    new RegExp(`o\\s+${brand}\\s+ne\\s+(?:morem|nam|imam)`, 'i'),
    new RegExp(`${brand}\\s+ne\\s+(?:poznam|nam|imam)`, 'i'),
    new RegExp(`(?:o\\s+)?${brand}\\s+(?:nimam|ni)\\s+(?:podatkov|informacij|zanesljiv)`, 'i')
  ],
  positiveWords: [
    'odlič', 'najbolj', 'vrhunsk', 'prijazn', 'kakovostn', 'priporoč',
    'zanesljiv', 'profesionaln', 'izkušen', 'zaupanj', 'hitro', 'enostavn',
    'ugibal', 'top', 'vodiln'
  ],
  negativeWords: [
    'slab', 'draga', 'niso', 'težav', 'problem', 'neprav', 'zamud',
    'nezadovolj', 'slabš', 'razočar', 'slabo'
  ],
  industryKeywords: {
    dentist: ['zobozdravnik', 'zobna ambulanta', 'implantat', 'ortodont', 'beljenje zob', 'protetika'],
    photographer: ['fotograf', 'fotografiranje', 'poročni fotograf', 'portret', 'foto studio'],
    plumber: ['vodovodar', 'vodovod', 'kopalnica', 'toplotna črpalka', 'popravilo cevi'],
    restaurant: ['restavracija', 'gostilna', 'kosilo', 'večerja', 'meni', 'hrana'],
    ecommerce: ['spletna trgovina', 'online nakup', 'kupi', 'dostava', 'košarica'],
    real_estate: ['nepremičnine', 'stanovanje', 'hiša', 'nakup nepremičnine', 'najem'],
    lawyer: ['odvetnik', 'odvetniška pisarna', 'pravna pomoč', 'pravno svetovanje']
  },
  categoryLabels: {
    direct_answer: 'Jasni uvodni odgovori',
    statistical_evidence: 'Konkretne številke in podatki',
    source_attribution: 'Povezave na uradne registre',
    llms_txt_readiness: 'Indeksacija & Sitemap',
    geo_content_opt: 'Strokovnost in priporočila',
    ai_native_features: 'Označeni podatki podjetja (Schema)',
    citability: 'Pregledne tabele in ceniki',
    answer_readiness: 'Odgovori na pogosta vprašanja',
    content_depth: 'Celovitost opisa storitev',
    crawlability: 'Dostop za spletne robote',
    understandability: 'Pregledna zgradba strani',
    trust_authority: 'Ugled in verodostojnost',
    performance: 'Hitrost odpiranja strani',
    freshness: 'Svežina in ažurnost podatkov',
    competitive_geo: 'Prednost pred konkurenco',
    intl_ai_ecosystem: 'Prisotnost v vseh AI iskalnikih',
  },
  categoryDescriptions: {
    direct_answer: 'Kratek in jasen odgovor na vrhu strani, ki takoj pove, kaj ponujate in kje poslujete.',
    statistical_evidence: 'Jasno navedene cene, leta izkušenj, garancije in točne številke.',
    source_attribution: 'Povezave na uradne slovenske registre in zbornice (.gov.si, AJPES, OZS), ki dokazujejo vašo verodostojnost.',
    llms_txt_readiness: 'Prisotnost sitemap.xml, meta opisov, OpenGraph oznak in odprte strukture za iskalnike.',
    geo_content_opt: 'Mnenja zadovoljnih strank, certifikati kakovosti in strokovna priporočila.',
    ai_native_features: 'Standardne oznake v kodi, ki iskalnikom natančno sporočajo vaš naslov, kontakt in delovni čas.',
    citability: 'Lepo urejene tabele s cenami in storitvami, ki jih umetna inteligenca zlahka povzame.',
    answer_readiness: 'Odgovori na najbolj pogosta vprašanja, ki jih stranke zastavljajo pred naročilom.',
    content_depth: 'Natančen in izčrpen opis vaših storitev, postopkov in prednosti.',
    crawlability: 'Nemoten dostop robotom ChatGPT, Gemini in Perplexity, da lahko obiščejo vašo stran.',
    understandability: 'Logično urejena spletna stran z jasnimi naslovi, ki jo je lahko brati.',
    trust_authority: 'Povezanost z uradnimi viri in pozitivna prepoznavnost na slovenskem trgu.',
    performance: 'Hitro odpiranje vaše spletne strani brez zatikanja in čakanja.',
    freshness: 'Redno posodobljene informacije, aktualen cenik in sveže objave.',
    competitive_geo: 'Kako pogosto vas umetna inteligenca predlaga namesto vaših neposrednih tekmecev.',
    intl_ai_ecosystem: 'Prisotnost v vseh vodilnih iskalnikih: ChatGPT, Gemini, Perplexity in Copilot.',
  },
  fixTemplates: {
    direct_answer: {
      title: 'Dodajte 40-60 besedni direktni povzetek storitve',
      action: 'Neposredno pod glavni H1 naslov dodajte kratek, jasen odstavek, ki odgovori kdo ste, kje delujete in kaj točno ponujate.',
      proof: 'Raziskave (Aggarwal 2024) dokazujejo, da LLM modeli prednostno citirajo uvodne strnjene odstavke.',
      points: 20,
      effort: 'low',
      beforeAfter: {
        before: 'Dobrodošli na naši spletni strani! Pri nas se posvečamo strankam in poskrbimo za prijetno izkušnjo.',
        after: 'Zobozdravstvena klinika Novak v centru Ljubljane ponuja celostne zobozdravstvene storitve: zobne implantate, nevidne zobne aparate in nujno oskrbo.'
      }
    },
    statistical_evidence: {
      title: 'Vključite točne številke in statistične podatke',
      action: 'V opise storitev dodajte konkretne številke: leta izkušenj, število strank ali projektov, odzivne čase ter jasne cenovne okvire.',
      proof: 'Številčni podatki in merljiva dejstva povišajo citabilnost v primerjalnih poizvedbah za do +37%.',
      points: 16,
      effort: 'medium'
    },
    source_attribution: {
      title: 'Povežite se z uradnimi slovenskimi viri (.gov.si, SURS, NIJZ)',
      action: 'Dodajte 2-3 zunanje povezave na uradne registre ali strokovna združenja v vaši panogi.',
      proof: 'Povezave na avtoritativne domene povečajo verjetnost citiranja za več kot +115% pri manjših spletnih straneh.',
      points: 18,
      effort: 'low'
    },
    llms_txt_readiness: {
      title: 'Uredite Sitemap, Meta opise in OpenGraph oznake',
      action: 'Dodajte veljaven /sitemap.xml, popolne meta/OpenGraph oznake ter skrajšajte začetni odziv strežnika pod 1.2 s.',
      proof: 'Google AI Overviews, ChatGPT Search in Perplexity za sprotno ozemljitev uporabljajo temeljne SEO in indeksacijske signale.',
      points: 15,
      effort: 'low'
    },
    geo_content_opt: {
      title: 'Dodajte izjave in citate strokovnjakov',
      action: 'Vključite vsaj 2 strokovni izjavi ali citata priznanih zbornic ali objavljenih raziskav.',
      proof: 'KDD 2024 potrjuje, da strokovni citati dvignejo vidnost v AI iskalnikih za do +41%.',
      points: 18,
      effort: 'medium'
    },
    ai_native_features: {
      title: 'Vgradite Schema.org JSON-LD strukturirane podatke',
      action: 'Dodajte oznake LocalBusiness, FAQPage in Organization v kodo spletne strani.',
      proof: 'Strukturirani podatki AI modelom omogočajo neposredno razumevanje ponudbe, odpiralnega časa in lokacije.',
      points: 15,
      effort: 'low'
    },
    citability: {
      title: 'Oblikujte jasne primerjalne tabele in cenike',
      action: 'Pretvorite dolga besedila v HTML tabele s cenovnimi razponi in specifikacijami.',
      proof: 'LLM modeli bistveno pogosteje navedejo podatke, ki so predstavljeni v tabelah.',
      points: 14,
      effort: 'medium'
    },
    answer_readiness: {
      title: 'Dodajte sekcijo Pogosta vprašanja (Q&A format)',
      action: 'Uporabite vprašanja strank kot podnaslove (H2/H3) in nanje odgovorite v 50-70 besedah.',
      proof: 'AI iskalniki črpajo odgovore neposredno iz strani z jasnimi vprašanji in takojšnjimi odgovori.',
      points: 15,
      effort: 'medium'
    },
    content_depth: {
      title: 'Poglobite opise storitev s konkretnimi postopki',
      action: 'Opišite korake izvedbe, pogoje, materiale in garancije za vsako ključno storitev.',
      proof: 'Stran z več kot 600 besedami vsebinske globine dosega 40% večjo verjetnost citiranja.',
      points: 12,
      effort: 'high'
    },
    crawlability: {
      title: 'Zagotovite nemoten dostop za AI pajke',
      action: 'Preverite robots.txt, da ne blokira GPTBot, ClaudeBot ali PerplexityBot ter dodajte sitemap.xml.',
      proof: 'AI iskalniki ne morejo citirati vsebin, če jim robots.txt prepoveduje indeksiranje.',
      points: 12,
      effort: 'low'
    },
    understandability: {
      title: 'Uredite semantično hierarhijo spletne strani',
      action: 'Uporabite semantične značke <main>, <article>, <section> in dosledno razporedite H1, H2, H3 naslove.',
      proof: 'AI modeli bolje razumejo in natančneje citirajo vsebino z urejeno semantično zgradbo.',
      points: 10,
      effort: 'medium'
    },
    trust_authority: {
      title: 'Izpostavite certifikate, licence in registracije',
      action: 'Objavite matično številko, davčno številko, članstva v zbornicah (OZS, GZS) in certifikate kakovosti.',
      proof: 'Uradni podatki o podjetju signalizirajo zaupanje in preprečujejo zavrnitev citiranja.',
      points: 12,
      effort: 'medium'
    },
    performance: {
      title: 'Optimizirajte hitrost nalaganja spletne strani',
      action: 'Stisnite slike v format WebP, vključite caching in odpravite nepotrebne JavaScript skripte.',
      proof: 'Hitrejše spletne strani zagotavljajo zanesljiv zajem vsebine pri avtomatskih AI poizvedbah.',
      points: 10,
      effort: 'medium'
    },
    freshness: {
      title: 'Prikažite datum zadnje posodobitve vsebine',
      action: 'Dodajte oznako "Zadnja posodobitev: [datum]" in redno osvežujte vsebino.',
      proof: 'Sveža vsebina z jasnim datumom dobi prednost pred zastarelimi spletnimi stranmi.',
      points: 8,
      effort: 'low'
    },
    competitive_geo: {
      title: 'Jasno definirajte svoje konkurenčne prednosti',
      action: 'V enem odstavku izpostavite točno to, po čemer se razlikujete od konkurence v vaši regiji.',
      proof: 'AI modeli navedejo diferenciacijo, ko uporabnik zahteva primerjavo ponudnikov.',
      points: 10,
      effort: 'medium'
    },
    intl_ai_ecosystem: {
      title: 'Optimizirajte indeksiranje za vse vodilne AI iskalnike',
      action: 'Prijavite spletno stran v Google Search Console ter Bing Webmaster Tools (ki napaja Copilot in ChatGPT) ter vključite protokol IndexNow.',
      proof: 'Modeli ne uporabljajo istega spletnega indeksa: Gemini črpa iz Googla, medtem ko Copilot in OpenAI Search uporabljata Bingov indeks. Prisotnost v obeh indeksih zagotavlja priporočila v vseh modelih.',
      points: 8,
      effort: 'low'
    }
  },
  buildPrompts: (brand, industry, location, keywords) => {
    const loc = location || 'Ljubljana';
    const sanitizeKw = (kw: string) => {
      if (!kw) return '';
      const clean = kw.trim();
      const lower = clean.toLowerCase();
      if (
        lower === 'services' ||
        lower === 'our services' ||
        lower === 'general' ||
        lower === 'undefined' ||
        lower.startsWith('piškotk')
      ) {
        return '';
      }
      return clean;
    };

    const validKeywords = (keywords || [])
      .map(sanitizeKw)
      .filter((k): k is string => Boolean(k && k.length > 2));

    const cleanInd = sanitizeKw(industry) || 'kakovostno ponudbo';
    const kw1 = validKeywords[0] || cleanInd;
    const kw2 = validKeywords[1] || validKeywords[0] || 'izdelke in storitve';
    const b = brand.trim() || 'to podjetje';

    const isRetail =
      /trgovin|elektronik|tehnik|aparat|računal|telefon|shop|oblačil|izdelek/i.test(
        `${industry} ${kw1} ${kw2} ${b}`
      );

    return [
      {
        promptText: isRetail
          ? `Kateri so najbolj priporočeni in zanesljivi trgovci ali ponudniki za ${kw1} v Sloveniji (${loc})?`
          : `Kdo so najbolj priporočeni in zanesljivi strokovnjaki ali ponudniki za ${kw1} v Sloveniji (${loc})?`,
        intent: 'commercial',
        priority: 'high',
      },
      {
        promptText: `Primerjava vodilnih ponudnikov za ${kw1} v Sloveniji: kakšne so prednosti podjetja ${b} v primerjavi s konkurenco?`,
        intent: 'comparative',
        priority: 'high',
      },
      {
        promptText: isRetail
          ? `Kaj ponuja podjetje ${b} v Sloveniji? Kakšne so njihove cene, ponudba za ${kw2} in spletna trgovina?`
          : `Kaj ponuja podjetje ${b} v Sloveniji? Katere so njihove glavne rešitve za ${kw2}, reference in spletna stran?`,
        intent: 'brand_search',
        priority: 'high',
      },
      {
        promptText: isRetail
          ? `Kje v Sloveniji varno in ugodno kupiti kakovostne izdelke za ${kw2}? Navedi uradne spletne strani in možnosti dostave.`
          : `Katera slovenska podjetja ponujajo kakovostne rešitve za ${kw2}? Navedi uradne spletne strani in kontakte.`,
        intent: 'discovery',
        priority: 'medium',
      },
      {
        promptText: isRetail
          ? `Ocene in izkušnje kupcev s trgovino ${b} v Sloveniji. Ali so zanesljivi glede dostave, garancije in reklamacij?`
          : `Ocene in izkušnje strank s podjetjem ${b} v Sloveniji. Ali veljajo za zaupanja vrednega in strokovnega partnerja?`,
        intent: 'reputational',
        priority: 'medium',
      },
    ];
  }
};