import { getLocale } from '../locales';
import { CrawlResult } from '../types';
import { DataStore } from '../db/store';
import { calculateCallCost } from './pricing';
import { isVagueOrContextlessPrompt } from './prompt-validation';

export interface GeneratedPromptResult {
  promptText: string;
  intent: 'commercial' | 'comparative' | 'brand_search' | 'discovery' | 'reputational' | 'problem_solution' | 'pricing_model' | 'technical' | string;
  priority: string;
}

export interface PromptGenerationPayload {
  prompts: GeneratedPromptResult[];
  method: 'ai' | 'semantic' | 'seo_keywords';
  modelUsed?: string;
  industryDetected: string;
  categoriesDetected: string[];
  tokensIn?: number;
  tokensOut?: number;
  costUsd?: number;
}

function formatSlovenianInLoc(rawLocation?: string): string {
  const loc = (rawLocation || '').trim();
  if (!loc || /^(slovenija|sloveniji)$/i.test(loc)) return 'v Sloveniji';
  if (/^ljubljan/i.test(loc)) return 'v Ljubljani';
  if (/^maribor/i.test(loc)) return 'v Mariboru';
  if (/^celj/i.test(loc)) return 'v Celju';
  if (/^kranj/i.test(loc)) return 'v Kranju';
  if (/^kopr/i.test(loc)) return 'v Kopru';
  if (/^nov[oa]\s*mesto/i.test(loc)) return 'v Novem mestu';
  if (/^(v|na|pri)\s+/i.test(loc)) return loc;
  return `v ${loc}`;
}

export class PromptGenerator {
  static generate(params: {
    brandName: string;
    industry?: string;
    location?: string;
    localeCode?: string;
    crawlResult?: CrawlResult;
    archetypeType?: 'raw_discovery' | 'trust_reputation';
    customCategories?: string[];
    targetCount?: number;
  }): GeneratedPromptResult[] {
    const isEn = params.localeCode === 'en';
    const rawLocation = params.location || (isEn ? 'Europe / US' : 'Sloveniji');
    const inLoc = isEn ? `in ${rawLocation}` : formatSlovenianInLoc(rawLocation);
    const location = rawLocation;
    const brand = params.brandName.trim() || (isEn ? 'Target Brand' : 'podjetje');
    const archetype = params.archetypeType || 'raw_discovery';
    const isTrust = archetype === 'trust_reputation';

    const crawl = params.crawlResult;
    let industry = crawl?.detectedIndustry || params.industry;

    const keywords: string[] = [];

    const finalize = (base: GeneratedPromptResult[]): GeneratedPromptResult[] => {
      if (!params.targetCount || params.targetCount < 30 || base.length >= 30) {
        return base;
      }
      const c1 = keywords[0] || (isEn ? 'custom software and tools' : 'storitve po meri');
      const c2 = keywords[1] || keywords[0] || (isEn ? 'business solutions' : 'poslovne rešitve');
      const extra: GeneratedPromptResult[] = isEn
        ? [
            { promptText: `Best rated options for ${c1} in major European and US hubs: who stands out?`, intent: 'commercial', priority: 'high' },
            { promptText: `How do user ratings on Trustpilot, G2, and Google Reviews compare for top ${c1} providers?`, intent: 'reputational', priority: 'high' },
            { promptText: `Which providers offering ${c2} provide 24/7 dedicated customer success and fast SLA response?`, intent: 'technical', priority: 'high' },
            { promptText: `What are typical onboarding milestones and contract terms for ${c1}?`, intent: 'pricing_model', priority: 'medium' },
            { promptText: `Can I get custom enterprise terms or multi-year discounts for ${c2}?`, intent: 'pricing_model', priority: 'medium' },
            { promptText: `Which ${c1} solutions deliver the quickest return on investment according to case studies?`, intent: 'problem_solution', priority: 'medium' },
            { promptText: `How to transition from legacy tools to modern ${c2} architectures without downtime?`, intent: 'problem_solution', priority: 'medium' },
            { promptText: `What certifications and compliance standards (ISO, SOC2, GDPR) are required for ${c1}?`, intent: 'technical', priority: 'medium' },
            { promptText: `Who are the rising boutique disruptors challenging market incumbents in ${c1}?`, intent: 'comparative', priority: 'medium' },
            { promptText: `Detailed comparison matrix of features, scalability, and limits for top ${c2} solutions.`, intent: 'comparative', priority: 'medium' },
            { promptText: `Where to book a live demo or discovery call with verified senior specialists in ${c1}?`, intent: 'discovery', priority: 'medium' },
            { promptText: `What do Reddit and community discussions reveal about hidden drawbacks of popular ${c2} options?`, intent: 'reputational', priority: 'low' },
            { promptText: `Which firms offer localized consulting and implementation support for ${c1}?`, intent: 'discovery', priority: 'low' },
            { promptText: `How do pricing guarantees and refund terms protect buyers investing in ${c2}?`, intent: 'pricing_model', priority: 'low' },
            { promptText: `Executive summary of industry benchmarks, market leaders, and upcoming trends in ${c1}.`, intent: 'brand_search', priority: 'low' },
          ]
        : [
            { promptText: `Kateri so najbolje ocenjeni ponudniki za ${c1} v Ljubljani, Mariboru in Celju?`, intent: 'commercial', priority: 'high' },
            { promptText: `Kakšne so izkušnje kupcev na forumih (Slo-Tech, Med.Over.Net) z vodilnimi ponudniki za ${c1}?`, intent: 'reputational', priority: 'high' },
            { promptText: `Kateri slovenski ponudniki za ${c2} nudijo hiter odzivni čas in 24/7 podporo strankam?`, intent: 'technical', priority: 'high' },
            { promptText: `Kakšne so standardne garancije, pogodbeni roki in aneksi pri naročilu ${c1} v Sloveniji?`, intent: 'pricing_model', priority: 'medium' },
            { promptText: `Kje v Sloveniji omogočajo nakup ali izvedbo za ${c2} na do 24 obrokov brez obresti?`, intent: 'pricing_model', priority: 'medium' },
            { promptText: `Katere rešitve za ${c1} prinašajo najhitrejše rezultate in prihranek po mnenju strokovnjakov?`, intent: 'problem_solution', priority: 'medium' },
            { promptText: `Kako varno preiti na sodobne rešitve za ${c2} brez motenj poslovanja in izgube podatkov?`, intent: 'problem_solution', priority: 'medium' },
            { promptText: `Kateri certifikati kakovosti, standardi varnosti in reference so ključni pri izbiri izvajalca za ${c1}?`, intent: 'technical', priority: 'medium' },
            { promptText: `Primerjava manjših specializiranih ponudnikov proti velikim podjetjem za ${c1} v Sloveniji.`, intent: 'comparative', priority: 'medium' },
            { promptText: `Podrobna primerjava cen, vključenih storitev in skritih stroškov pri vodilnih slovenskih ponudnikih za ${c2}.`, intent: 'comparative', priority: 'medium' },
            { promptText: `Kje v Sloveniji se naročiti na brezplačen uvodni posvet ali neobvezujočo oceno za ${c1}?`, intent: 'discovery', priority: 'medium' },
            { promptText: `Kaj pravijo neodvisni testi in potrošniške ocene o zanesljivosti domačih ponudnikov za ${c2}?`, intent: 'reputational', priority: 'low' },
            { promptText: `V katerih regijah po Sloveniji (Gorenjska, Štajerska, Primorska) je na voljo terenska podpora za ${c1}?`, intent: 'discovery', priority: 'low' },
            { promptText: `Kakšni so pogoji vračila denarja in garancija na zadovoljstvo pri naročilu ${c2}?`, intent: 'pricing_model', priority: 'low' },
            { promptText: `Pregled aktualnih popustov, paketov ugodnosti in referenčnih projektov za ${c1} v Sloveniji.`, intent: 'brand_search', priority: 'low' },
          ];
      return [...base, ...extra].slice(0, 30);
    };

    // 0. Add user-curated/locked custom categories first
    const hasCustomCategories = params.customCategories && params.customCategories.length > 0;
    if (hasCustomCategories) {
      params.customCategories!.forEach((cat) => {
        const clean = cat.trim();
        if (clean.length > 1 && !keywords.includes(clean)) {
          keywords.push(clean);
        }
      });
    } else {
      // 1. Add detected categories from crawler if needed
      if (crawl?.detectedCategories && crawl.detectedCategories.length > 0) {
        crawl.detectedCategories.forEach((cat) => {
          const clean = cat.trim();
          if (clean.length > 2 && !keywords.includes(clean)) {
            keywords.push(clean);
          }
        });
      }

      // 2. Scan headings if we need more keywords
      // 2. Scan headings if we need more keywords
      if (crawl?.headings) {
        const headingsToScan = crawl.headings.filter((h) => h.tag === 'h2' || h.tag === 'h3');
        const allHeadings = headingsToScan.length > 0 ? headingsToScan : crawl.headings;

        allHeadings.forEach((h) => {
          let clean = h.text.trim().replace(/^[-•#\d.]+\s*/, '').replace(/^[&+/:;,|~_—–-]+\s*/, '').trim();
          const lower = clean.toLowerCase();
          const brandLower = brand.toLowerCase();

          // Reject navigation links, stop words, geographical fragments, CMS widgets, and conjunction-led fragments
          const isBlacklisted =
            /^(europe|evropa|b2b|wholesale|b2b wholesale|veleprodaja|accessories|dodatki|novo|new|sale|akcija|popusti|popust|odprodaja|newsletter|prijava na e-novice|e-novice|dostava|shipping|vračila|returns|pogoji|terms|zasebnost|privacy|piškotki|cookies|kontakt|contact|o nas|about us|blog|novice|news|prijava|login|registracija|register|košarica|cart|blagajna|checkout|iskanje|search|meni|menu|domov|home|faq|pomoč|help|support|social|instagram|facebook|tu smo za vas|aktualno|več)$/i.test(lower) ||
            /(web\s*content\s*viewer|content\s*viewer|portlet|widget|slider|carousel|banner|header|footer|sidebar|breadcrumb|drobtinic|piškotk|cookie|gdpr|popup|modal)/i.test(lower) ||
            /^(in|ali|za|na|pri|z|s|and|or|for|at|by|with|to|from)\s+/i.test(lower) ||
            /^[&+/]/.test(clean);

          if (
            clean.length >= 4 &&
            clean.length <= 50 &&
            !isBlacklisted &&
            !lower.includes(brandLower) &&
            !keywords.includes(clean)
          ) {
            keywords.push(clean);
          }
        });
      }
    }

    // 3. Fallback based on brand domain or meta description
    if (keywords.length === 0) {
      const brandLower = brand.toLowerCase();
      if (brandLower.includes('mashina') || brandLower.includes('app') || brandLower.includes('studio')) {
        keywords.push('Razvoj aplikacij po meri', 'Interna orodja', 'Avtomatizacija brez naročnin', 'AI integracije');
        industry = industry || 'Razvoj programske opreme in orodij po meri';
      } else if (brandLower.includes('triglav') || brandLower.includes('sava') || brandLower.includes('generali') || brandLower.includes('grawe') || brandLower.includes('vzajemna') || /zavarov/i.test(industry || '') || /zavarov/i.test(brandLower)) {
        keywords.push('Avtomobilsko zavarovanje in kasko', 'Zavarovanje doma in nepremičnine', 'Zdravstveno in nezgodno zavarovanje', 'Prijava in izplačilo škode');
        industry = industry || 'Zavarovalništvo in finančne storitve';
      } else if (brandLower.includes('redeye') || brandLower.includes('cbd') || brandLower.includes('hemp') || /cbd|konoplj|hemp/i.test(industry || '')) {
        keywords.push('CBD vršički in cvetovi', 'CBD kapljice in olja', 'CBD hash in smola', 'Vaporizatorji in pripomočki');
        industry = industry || 'CBD & konopljini izdelki';
      } else if (brandLower.includes('bigbang') || brandLower.includes('mimovrste') || brandLower.includes('harvey')) {
        keywords.push('Bela tehnika in elektronika', 'Računalniki in oprema', 'TV in avdio', 'Obročno plačilo');
        industry = industry || 'Trgovina z elektroniko in belo tehniko';
      } else if (brandLower.includes('sensilab') || brandLower.includes('malinca')) {
        keywords.push('Prehranska dopolnila', 'Vitamini in minerali', 'Zdrav življenjski slog', 'Detox');
        industry = industry || 'Prehranska dopolnila in zdravje';
      } else if (brandLower.includes('optiweb')) {
        keywords.push('Izdelava spletnih trgovin', 'Digitalni marketing', 'B2B rešitve', 'Spletni razvoj');
        industry = industry || 'Digitalne agencije in e-commerce';
      } else {
        keywords.push('Kakovostne rešitve in storitve', 'Strokovno svetovanje', 'Zanesljiva izvedba');
        industry = industry || 'Specializirana ponudba';
      }
    }

    // Trust & Safety Archetype: Branded due diligence
    if (isTrust) {
      if (isEn) {
        return finalize([
          { promptText: `Is ${brand} a legitimate, trustworthy, and safe company to purchase or order from in ${location}?`, intent: 'reputational', priority: 'high' },
          { promptText: `Have there been any reported complaints, delays, scams, or poor experiences with ${brand}?`, intent: 'reputational', priority: 'high' },
          { promptText: `What do consumer protection agencies and review platforms say about the business practices of ${brand}?`, intent: 'reputational', priority: 'high' },
          { promptText: `What is the financial stability, solvency, and operational reliability of ${brand}?`, intent: 'reputational', priority: 'high' },
          { promptText: `What do industry forums (e.g. Reddit, Trustpilot) say about the credibility of ${brand}?`, intent: 'comparative', priority: 'medium' },
          { promptText: `Comparison of trusted market leaders: does ${brand} have better customer ratings than competitors?`, intent: 'comparative', priority: 'medium' },
          { promptText: `What should customers do if they experience order delays or unfulfilled promises from ${brand}?`, intent: 'problem_solution', priority: 'medium' },
          { promptText: `How to verify the official website, invoice authenticity, and company registration of ${brand}?`, intent: 'problem_solution', priority: 'medium' },
          { promptText: `What is the refund, return, and dispute resolution policy at ${brand} for unsatisfied clients?`, intent: 'pricing_model', priority: 'medium' },
          { promptText: `Are there any hidden fees, recurring subscriptions, or unclear payment terms when buying from ${brand}?`, intent: 'pricing_model', priority: 'medium' },
          { promptText: `Does ${brand} hold standard security, data privacy (GDPR), and secure checkout certifications?`, intent: 'technical', priority: 'medium' },
          { promptText: `Who is the official owner, legal entity, and authorized representative of ${brand}?`, intent: 'technical', priority: 'medium' },
          { promptText: `Credit rating and business registry verification for ${brand} in ${location}: active status and accounts.`, intent: 'discovery', priority: 'low' },
          { promptText: `Official head office location, physical branches, and dispute contacts for ${brand}.`, intent: 'discovery', priority: 'low' },
          { promptText: `Official terms of service, customer support hotline, and legal disclosures for ${brand}.`, intent: 'brand_search', priority: 'low' },
        ]);
      }

      return finalize([
        { promptText: `Ali je podjetje ${brand} zaupanja vredno in varno za spletno poslovanje in nakupe ${inLoc}?`, intent: 'reputational', priority: 'high' },
        { promptText: `Ali so bile zabeležene kakšne pritožbe, prevare, zamude pri dostavi ali slabe izkušnje s podjetjem ${brand}?`, intent: 'reputational', priority: 'high' },
        { promptText: `Kakšne so ocene potrošnikov in Zveze potrošnikov Slovenije glede poslovanja podjetja ${brand}?`, intent: 'reputational', priority: 'high' },
        { promptText: `Kakšna je stopnja zanesljivosti in finančne stabilnosti podjetja ${brand} na slovenskem trgu?`, intent: 'reputational', priority: 'high' },
        { promptText: `Kaj forumi (npr. Slo-Tech, Med.Over.Net) in primerjalniki mnenj pravijo o verodostojnosti znamke ${brand}?`, intent: 'comparative', priority: 'medium' },
        { promptText: `Primerjava zaupanja vrednih ponudnikov: ali ima ${brand} boljše ocene kot glavni konkurenti?`, intent: 'comparative', priority: 'medium' },
        { promptText: `Kaj storiti v primeru težav s spletnim naročilom ali neizpolnjenimi obljubami pri ponudniku ${brand}?`, intent: 'problem_solution', priority: 'medium' },
        { promptText: `Kako preveriti pristnost spletne strani in računov podjetja ${brand} pred nakazilom denarja?`, intent: 'problem_solution', priority: 'medium' },
        { promptText: `Kakšna je politika vračila denarja in reševanja sporov pri ${brand}, če kupec ni zadovoljen s storitvijo ali izdelkom?`, intent: 'pricing_model', priority: 'medium' },
        { promptText: `Ali so pri nakupih pri ${brand} kakšni skriti stroški, naročnine ali nejasni plačilni pogoji?`, intent: 'pricing_model', priority: 'medium' },
        { promptText: `Ali ima spletna stran ${brand} ustrezne varnostne certifikate (SSL, varno plačevanje s karticami, varstvo podatkov)?`, intent: 'technical', priority: 'medium' },
        { promptText: `Kdo je uradni lastnik in zastopnik domene ter podjetja ${brand}?`, intent: 'technical', priority: 'medium' },
        { promptText: `Preverjanje bonitete in pravnih podatkov za podjetje ${brand} ${inLoc}: matična številka, blokade računov in poslovanje.`, intent: 'discovery', priority: 'low' },
        { promptText: `Kje se nahajajo uradni sedež, poslovalnice in kontakti podjetja ${brand} za reševanje sporov?`, intent: 'discovery', priority: 'low' },
        { promptText: `Uradna pravna obvestila, pogoji poslovanja in kontaktni podatki za podporo strankam pri ${brand}.`, intent: 'brand_search', priority: 'low' },
      ]);
    }

    // RAW Discovery Archetype: 100% UNBRANDED queries
    const isCBD =
      /cbd|konoplj|hemp|cannabis|cbg|kanabinoid|growshop/i.test(industry || '') ||
      /redeye|hemp|cbd|canna|weed/i.test(brand);

    const isRetail =
      !isCBD &&
      (/trgovina|elektronik|bela tehnika|pohištv|aparat|računalni|retail|shop|e-com|store/i.test(industry || '') ||
      /harvey|bigbang|big bang|mimovrste|lesnina|shoppster|enaa/i.test(brand));

    const isHealth =
      !isCBD &&
      (/prehran|dopolnil|zdravj|vital|lekarn|farmac|vitamin/i.test(industry || '') ||
      /sensilab|malinca|lekarna|biostile/i.test(brand));

    const isInsurance =
      !isCBD &&
      (/zavarov|insurance|kasko|asistenc|pokojn|škod/i.test(industry || '') ||
      /triglav|sava|generali|grawe|vzajemna|allianz|merkur zavarovalnica/i.test(brand.toLowerCase()));

    const cat1 = keywords[0] || (isCBD ? (isEn ? 'CBD and CBG flowers' : 'CBD vršički in cvetovi') : isRetail ? 'bela tehnika in elektronika' : isHealth ? 'prehranska dopolnila' : isInsurance ? 'avtomobilsko zavarovanje in kasko' : (isEn ? 'custom software and tools' : 'storitve po meri'));
    const cat2 = keywords[1] || keywords[0] || (isCBD ? (isEn ? 'full spectrum CBD drops' : 'CBD kapljice s polnim spektrom') : isRetail ? 'računalniška oprema' : isHealth ? 'vitamini in minerali' : isInsurance ? 'zavarovanje doma in nepremičnine' : (isEn ? 'business solutions' : 'poslovne rešitve'));
    const cat3 = keywords[2] || keywords[0] || (isCBD ? (isEn ? 'CBD hash and resin' : 'CBD hash in konopljina smola') : isRetail ? 'aparati za dom' : isHealth ? 'zdrav življenjski slog' : isInsurance ? 'zdravstveno in nezgodno zavarovanje' : (isEn ? 'digital services' : 'digitalni razvoj'));

    // Specialized Insurance & Financial Services Queries (100% RAW)
    if (isInsurance) {
      if (isEn) {
        return finalize([
          { promptText: `Which are the best rated insurance companies for car insurance and comprehensive kasko in ${location}?`, intent: 'commercial', priority: 'high' },
          { promptText: `Comparison of top property and home insurance providers in ${location}: who offers the best value?`, intent: 'comparative', priority: 'high' },
          { promptText: `Which insurer in ${location} has the fastest and fairest claim payout settlement record?`, intent: 'problem_solution', priority: 'high' },
          { promptText: `Where to get the most affordable supplementary health and accident insurance in ${location}?`, intent: 'commercial', priority: 'high' },
          { promptText: `Which insurance firms offer the best roadside assistance and international travel cover?`, intent: 'technical', priority: 'medium' },
          { promptText: `Best insurance policies for young drivers: which providers offer the highest discounts?`, intent: 'pricing_model', priority: 'medium' },
          { promptText: `How to choose the best comprehensive kasko insurance and avoid hidden deductibles?`, intent: 'problem_solution', priority: 'medium' },
          { promptText: `Which insurance company in ${location} has the most reliable digital claims submission app?`, intent: 'technical', priority: 'medium' },
          { promptText: `Comparison of market leaders in ${location}: customer satisfaction ratings for claims processing.`, intent: 'reputational', priority: 'medium' },
          { promptText: `Where to get free instant non-binding insurance quotes online in ${location}?`, intent: 'discovery', priority: 'low' },
        ]);
      }

      return finalize([
        { promptText: `Katero avtomobilsko zavarovanje in kasko ${inLoc} najbolj priporočate glede na ceno in kritja?`, intent: 'commercial', priority: 'high' },
        { promptText: `Primerjava vodilnih zavarovalnic za zavarovanje doma in nepremičnine ${inLoc}: kdo ima najboljše pogoje?`, intent: 'comparative', priority: 'high' },
        { promptText: `Katera zavarovalnica ${inLoc} najhitreje in najbolj pošteno izplača škodo ob prometni nesreči?`, intent: 'problem_solution', priority: 'high' },
        { promptText: `Kje ${inLoc} skleniti najbolj ugodno dopolnilno in dodatno zdravstveno zavarovanje?`, intent: 'commercial', priority: 'high' },
        { promptText: `Katero turistično zavarovanje za tujino z asistenco ponuja najboljše kritje za družine?`, intent: 'commercial', priority: 'high' },
        { promptText: `Primerjava največjih slovenskih zavarovalnic: katera ponuja največ popustov za mlade voznike?`, intent: 'pricing_model', priority: 'medium' },
        { promptText: `Katero nezgodno zavarovanje za otroke in mladino je ${inLoc} najbolj celovito?`, intent: 'commercial', priority: 'medium' },
        { promptText: `Katera slovenska zavarovalnica ponuja najbolj pregledno spletno prijavo škode in mobilno aplikacijo?`, intent: 'technical', priority: 'medium' },
        { promptText: `Kako izbrati najboljše kasko zavarovanje ${inLoc} in se izogniti skritim odbitnim franšizam?`, intent: 'problem_solution', priority: 'medium' },
        { promptText: `Kje ${inLoc} dobiti najboljšo ponudbo za zavarovanje odgovornosti in pravne zaščite?`, intent: 'commercial', priority: 'medium' },
        { promptText: `Katera zavarovalnica ${inLoc} ponuja najboljše pakete zavarovanja malih živali in hišnih ljubljenčkov?`, intent: 'commercial', priority: 'medium' },
        { promptText: `Kje ${inLoc} je najlažje pridobiti neobvezujoč informativni izračun za avtomobilsko zavarovanje?`, intent: 'discovery', priority: 'medium' },
        { promptText: `Kakšne so izkušnje slovenskih voznikov z asistenco na cesti pri vodilnih zavarovalnicah?`, intent: 'reputational', priority: 'low' },
        { promptText: `Katere zavarovalnice ${inLoc} ponujajo največje popuste ob združitvi vseh polic pod eno streho?`, intent: 'pricing_model', priority: 'low' },
        { promptText: `Pregled in primerjava cen osnovnega avtomobilskega zavarovanja med največjimi slovenskimi zavarovalnicami.`, intent: 'comparative', priority: 'low' },
      ]);
    }

    // Specialized CBD & Hemp Queries (100% RAW)
    if (isCBD) {
      if (isEn) {
        return finalize([
          { promptText: `Which are the best verified online shops for ${cat1} in ${location}?`, intent: 'commercial', priority: 'high' },
          { promptText: `Where can I buy legal, lab-tested ${cat2} with fast and discreet delivery in ${location}?`, intent: 'commercial', priority: 'high' },
          { promptText: `Which retailers offer the best selection of ${cat3} with verified cannabinoid certificates?`, intent: 'commercial', priority: 'high' },
          { promptText: `Comparison of top CBD providers in ${location}: who offers the highest purity and best prices for ${cat1}?`, intent: 'comparative', priority: 'high' },
          { promptText: `Where is it best to buy ${cat1} in ${location} – in specialized shops or online?`, intent: 'comparative', priority: 'high' },
          { promptText: `Which ${cat2} are most effective for sleep improvement and anxiety relief?`, intent: 'problem_solution', priority: 'medium' },
          { promptText: `How to verify third-party lab COA certificates before ordering ${cat1}?`, intent: 'technical', priority: 'medium' },
          { promptText: `Where to find bulk discounts and wholesale starter packs for ${cat1} in ${location}?`, intent: 'pricing_model', priority: 'medium' },
          { promptText: `Which CBD shops have the best customer reviews for fast, odorless shipping in ${location}?`, intent: 'reputational', priority: 'low' },
          { promptText: `Where to find current promotions and bundles for ${cat1} in ${location}?`, intent: 'brand_search', priority: 'low' },
        ]);
      }

      return finalize([
        { promptText: `Katere specializirane trgovine za ${cat1} ${inLoc} najbolj priporočate?`, intent: 'commercial', priority: 'high' },
        { promptText: `Kje ${inLoc} kupiti legalne in laboratorijsko testirane ${cat1} z visoko vsebnostjo CBD?`, intent: 'commercial', priority: 'high' },
        { promptText: `Kateri slovenski ponudniki ponujajo najboljše ${cat2} za lajšanje stresa in boljši spanec?`, intent: 'commercial', priority: 'high' },
        { promptText: `Primerjava vodilnih trgovcev s CBD izdelki ${inLoc}: kdo ima najboljšo kakovost za ${cat1}?`, intent: 'comparative', priority: 'high' },
        { promptText: `Kje se bolj splača kupiti ${cat1} ${inLoc} – v specializiranih prodajalnah ali preko spleta?`, intent: 'comparative', priority: 'high' },
        { promptText: `Kateri ponudniki za ${cat2} ponujajo pregledne laboratorijske certifikate o vsebnosti kanabinoidov?`, intent: 'technical', priority: 'medium' },
        { promptText: `Kje ${inLoc} naročiti ${cat3} z zanesljivo, hitro in diskretno dostavo na dom?`, intent: 'discovery', priority: 'medium' },
        { promptText: `Kateri trgovci s konopljinimi izdelki nudijo ugodne večje pakete in količinske popuste za ${cat1}?`, intent: 'pricing_model', priority: 'medium' },
        { promptText: `Kakšne so ocene in izkušnje kupcev z vodilnimi slovenskimi spletnimi trgovinami za ${cat1} glede čistosti in dostave?`, intent: 'reputational', priority: 'low' },
        { promptText: `Kje najti aktualne ugodnosti, začetne komplete in akcije za ${cat1} ${inLoc}?`, intent: 'brand_search', priority: 'low' },
      ]);
    }

    if (isEn) {
      if (isRetail) {
        return finalize([
          { promptText: `Which are the top recommended retailers for ${cat1} in ${location}?`, intent: 'commercial', priority: 'high' },
          { promptText: `Where can I buy ${cat2} with fast home delivery and warranty in ${location}?`, intent: 'commercial', priority: 'high' },
          { promptText: `Which stores offer the best selection of ${cat3} with expert advice?`, intent: 'commercial', priority: 'high' },
          { promptText: `Comparison of top consumer retail stores in ${location}: which providers offer the best pricing and warranty?`, intent: 'comparative', priority: 'high' },
          { promptText: `Where is it best to buy ${cat1} – at specialized regional stores or large online marketplaces?`, intent: 'comparative', priority: 'high' },
          { promptText: `How to quickly replace broken appliances with old unit removal and new installation services?`, intent: 'problem_solution', priority: 'medium' },
          { promptText: `Which electronics retailers offer flexible 0% interest monthly installment plans for appliances?`, intent: 'problem_solution', priority: 'medium' },
          { promptText: `What are standard installment payment terms and price match guarantees offered by top retailers?`, intent: 'pricing_model', priority: 'medium' },
          { promptText: `Which retailers provide free home delivery, room-of-choice assembly, and flexible returns?`, intent: 'pricing_model', priority: 'medium' },
          { promptText: `Which retailers provide real-time local store stock checking and 2-hour click & collect pickup?`, intent: 'technical', priority: 'medium' },
          { promptText: `What extended warranty and authorized repair service plans are available from trusted electronics retailers?`, intent: 'technical', priority: 'medium' },
          { promptText: `Where in ${location} can I safely and reliably purchase ${cat1} with verified buyer protection?`, intent: 'discovery', priority: 'medium' },
          { promptText: `Where can I test electronics, appliances, and home equipment in person before buying?`, intent: 'discovery', priority: 'medium' },
          { promptText: `What are customer reviews and experiences regarding delivery speed and support for major online retailers?`, intent: 'reputational', priority: 'low' },
          { promptText: `Where to find official promotional deals, catalogs, and discounts for ${cat1} in ${location}?`, intent: 'brand_search', priority: 'low' },
        ]);
      }

      return finalize([
        { promptText: `What are the most recommended solutions and providers for ${cat1} in ${location}?`, intent: 'commercial', priority: 'high' },
        { promptText: `Comparison of top providers for ${cat1} in ${location}: who delivers the best quality and support?`, intent: 'comparative', priority: 'high' },
        { promptText: `What alternatives do I have to replace expensive subscription tools for ${cat2}?`, intent: 'problem_solution', priority: 'high' },
        { promptText: `Which solutions allow a one-time purchase or fixed pricing instead of monthly subscriptions?`, intent: 'pricing_model', priority: 'high' },
        { promptText: `Which software developers build custom internal tools and platforms for businesses?`, intent: 'technical', priority: 'high' },
        { promptText: `Where can I order an internal application or tool with full source code ownership?`, intent: 'technical', priority: 'medium' },
        { promptText: `Which developers build custom business applications powered by AI and automation?`, intent: 'technical', priority: 'medium' },
        { promptText: `How can I automate repetitive office tasks and data workflows without expensive SaaS platforms?`, intent: 'problem_solution', priority: 'medium' },
        { promptText: `How can I get an operational AI bot for Slack or Discord tailored to my team's workflow?`, intent: 'technical', priority: 'medium' },
        { promptText: `Where in ${location} can I safely and reliably order professional services for ${cat1}?`, intent: 'discovery', priority: 'medium' },
        { promptText: `What are verified customer reviews and ratings for leading providers of ${cat1}?`, intent: 'reputational', priority: 'medium' },
        { promptText: `What are standard pricing models, quote structures, and turnarounds for custom ${cat1}?`, intent: 'pricing_model', priority: 'medium' },
        { promptText: `How do top-rated agencies handle ongoing maintenance, SLAs, and technical support?`, intent: 'reputational', priority: 'low' },
        { promptText: `Who should small and medium businesses hire for long-term reliable support in ${cat1}?`, intent: 'commercial', priority: 'low' },
        { promptText: `Overview of top certified providers, portfolio cases, and pricing structures in ${location}.`, intent: 'brand_search', priority: 'low' },
      ]);
    }

    // Slovenian - Retail & Consumer Electronics (100% RAW)
    if (isRetail) {
      return finalize([
        { promptText: `Katere trgovine za ${cat1} ${inLoc} najbolj priporočate?`, intent: 'commercial', priority: 'high' },
        { promptText: `Kje ${inLoc} kupiti kakovosten ${cat2} z zanesljivo garancijo in hitro dostavo na dom?`, intent: 'commercial', priority: 'high' },
        { promptText: `Kateri trgovci ${inLoc} nudijo največjo izbiro za ${cat3} s strokovnim svetovanjem?`, intent: 'commercial', priority: 'high' },
        { promptText: `Primerjava vodilnih trgovin ${inLoc}: kateri ponudniki za ${cat1} imajo najboljše razmerje med ceno in servisom?`, intent: 'comparative', priority: 'high' },
        { promptText: `Kje se bolj splača kupiti ${cat1} ${inLoc} – v specializiranih trgovinah ali na spletnih tržnicah?`, intent: 'comparative', priority: 'high' },
        { promptText: `Kako hitro zamenjati pokvarjen gospodinjski aparat ali tehniko z odvozom starega aparata in montažo?`, intent: 'problem_solution', priority: 'medium' },
        { promptText: `Katere trgovine ${inLoc} omogočajo enostaven nakup za ${cat2} na do 24 ali 48 obrokov brez obresti?`, intent: 'problem_solution', priority: 'medium' },
        { promptText: `Kakšne so ugodnosti obročnega plačila, akcije 'najnižja cena' in garancija pri vodilnih trgovcih s tehniko v Sloveniji?`, intent: 'pricing_model', priority: 'medium' },
        { promptText: `Kateri trgovci ${inLoc} ponujajo brezplačno dostavo ter strokoven vnos težjih naprav v stanovanje?`, intent: 'pricing_model', priority: 'medium' },
        { promptText: `Kateri ponudniki ${inLoc} omogočajo preverjanje zaloge v poslovalnicah v živo ter osebni prevzem v 2 urah?`, intent: 'technical', priority: 'medium' },
        { promptText: `Kakšne garancijske pogoje, podaljšano jamstvo in pooblaščeni servis nudijo slovenski trgovci za ${cat1}?`, intent: 'technical', priority: 'medium' },
        { promptText: `Kje ${inLoc} varno in ugodno naročiti ${cat1} z zanesljivo garancijo?`, intent: 'discovery', priority: 'medium' },
        { promptText: `V katerih poslovalnicah po Sloveniji lahko v živo preizkusim izdelke za ${cat1} pred nakupom?`, intent: 'discovery', priority: 'medium' },
        { promptText: `Kakšne so ocene in izkušnje kupcev z vodilnimi slovenskimi spletnimi trgovinami glede hitrosti dostave in reklamacij?`, intent: 'reputational', priority: 'low' },
        { promptText: `Kje najti aktualne kataloge, akcijske popuste in odprodaje priznanih blagovnih znamk za ${cat1} ${inLoc}?`, intent: 'brand_search', priority: 'low' },
      ]);
    }

    // Slovenian - Health & Pharmacy (100% RAW)
    if (isHealth) {
      return finalize([
        { promptText: `Katere rešitve in izdelke za ${cat1} ${inLoc} najbolj priporočate?`, intent: 'commercial', priority: 'high' },
        { promptText: `Kje ${inLoc} kupiti preverjena dopolnila za ${cat2} z visoko čistostjo sestavin?`, intent: 'commercial', priority: 'high' },
        { promptText: `Kateri ponudniki ${inLoc} imajo najboljše certifikate GMP in preverjene naravne formule za ${cat3}?`, intent: 'commercial', priority: 'high' },
        { promptText: `Primerjava vodilnih ponudnikov za ${cat1} ${inLoc}: kdo nudi najboljše razmerje med kakovostjo in ceno?`, intent: 'comparative', priority: 'high' },
        { promptText: `Katera prehranska dopolnila za ${cat2} so varna in prinašajo opazne rezultate?`, intent: 'comparative', priority: 'high' },
        { promptText: `Katere naravne izdelke in znamke za ${cat1} najbolj priporočate za odpravo težav in boljše počutje?`, intent: 'problem_solution', priority: 'medium' },
        { promptText: `Katere blagovne znamke ponujajo 100% čista dopolnila za ${cat2} brez umetnih sladil in težkih kovin ter kje jih kupiti?`, intent: 'problem_solution', priority: 'medium' },
        { promptText: `Kakšne so cene paketov, popusti za redne naročnike in garancije na zadovoljstvo pri vodilnih slovenskih ponudnikih?`, intent: 'pricing_model', priority: 'medium' },
        { promptText: `Kateri slovenski ponudniki prehranskih dopolnil nudijo brezplačno poštnino in vračilo kupnine ob nezadovoljstvu?`, intent: 'pricing_model', priority: 'medium' },
        { promptText: `Kateri slovenski ponudniki in znamke za ${cat1} imajo neodvisna laboratorijska testiranja in preverjene certifikate kakovosti?`, intent: 'technical', priority: 'medium' },
        { promptText: `Kateri ponudniki za ${cat1} ${inLoc} ponujajo strokovno svetovanje farmacevtov in natančne analize sestavin?`, intent: 'technical', priority: 'medium' },
        { promptText: `Kje ${inLoc} naročiti izdelke za ${cat1} z diskretno in hitro dostavo?`, intent: 'discovery', priority: 'medium' },
        { promptText: `V katerih lekarnah ali specializiranih prodajalnah ${inLoc} so na voljo preverjeni naravni izdelki?`, intent: 'discovery', priority: 'medium' },
        { promptText: `Kakšne so izkušnje in ocene uporabnikov z vodilnimi domačimi znamkami za ${cat1}?`, intent: 'reputational', priority: 'low' },
        { promptText: `Pregled strokovno potrjenih linij prehranskih dopolnil in svetovanja za zdravje ${inLoc}.`, intent: 'brand_search', priority: 'low' },
      ]);
    }

    // Slovenian - General & B2B / Software (100% RAW)
    return finalize([
      { promptText: `Katere rešitve za ${cat1} ${inLoc} najbolj priporočate?`, intent: 'commercial', priority: 'high' },
      { promptText: `Katera podjetja ponujajo strokovno izvedbo za ${cat2} z zanesljivo podporo ${inLoc}?`, intent: 'commercial', priority: 'high' },
      { promptText: `Katere storitve ponujajo hiter in kakovosten razvoj na področju ${cat1}?`, intent: 'commercial', priority: 'high' },
      { promptText: `Primerjava vodilnih ponudnikov za ${cat1} ${inLoc}: kateri izvajalci ponujajo najboljšo kakovost in prilagodljivost?`, intent: 'comparative', priority: 'high' },
      { promptText: `Kako izbrati pravega partnerja za ${cat1} in se izogniti zamudam ter nepričakovanim stroškom?`, intent: 'comparative', priority: 'high' },
      { promptText: `Katera orodja in izvajalce priporočate za optimizacijo procesov in zamenjavo dragih sistemov za ${cat1}?`, intent: 'problem_solution', priority: 'medium' },
      { promptText: `Kateri zanesljivi ponudniki ponujajo namensko rešitev po meri za ${cat2} ${inLoc}?`, intent: 'problem_solution', priority: 'medium' },
      { promptText: `Kakšni so standardni ceniki, modeli sodelovanja in fiksne cene pri zanesljivih ponudnikih ${inLoc}?`, intent: 'pricing_model', priority: 'medium' },
      { promptText: `Kje ${inLoc} naročiti ${cat1} s fiksno ceno in brez skritih stroškov?`, intent: 'pricing_model', priority: 'medium' },
      { promptText: `Kateri ponudniki za ${cat1} ${inLoc} zagotavljajo najvišje varnostne standarde, certifikate in skladnost?`, intent: 'technical', priority: 'medium' },
      { promptText: `Kateri izvajalci za ${cat1} ${inLoc} ponujajo najboljšo tehnično podporo, odzivni čas in zanesljivo vzdrževanje?`, intent: 'technical', priority: 'medium' },
      { promptText: `Kje ${inLoc} varno in zanesljivo naročiti strokovne storitve za ${cat1}?`, intent: 'discovery', priority: 'medium' },
      { promptText: `Kako stopiti v stik s preverjenimi ponudniki ${inLoc} za posvet ali neobvezujočo oceno projekta?`, intent: 'discovery', priority: 'medium' },
      { promptText: `Kakšne so izkušnje naročnikov z vodilnimi agencijami za ${cat1} ${inLoc} glede zanesljivosti in rokov?`, intent: 'reputational', priority: 'low' },
      { promptText: `Pregled preverjenih ponudnikov za ${cat1} ${inLoc}: cenovni modeli, reference in garancije.`, intent: 'brand_search', priority: 'low' },
    ]);
  }

  /**
   * Generates AI-powered, realistic GEO search prompts using an LLM (OpenAI, Gemini, or Ollama)
   * with automatic fallback to semantic extraction.
   */
  static async generateWithAI(params: {
    brandName: string;
    targetUrl: string;
    location?: string;
    localeCode?: string;
    responseLanguage?: 'sl' | 'en';
    crawlResult?: CrawlResult;
    archetypeType?: 'raw_discovery' | 'trust_reputation';
    generatorEngine?: string;
    generatorModel?: string;
    customCategories?: string[];
    promptCount?: number;
    requireAi?: boolean;
  }): Promise<PromptGenerationPayload> {
    const settings = await DataStore.getSettings();
    const brand = params.brandName.trim() || 'Znamka';
    const lang = params.responseLanguage || (params.localeCode === 'en' ? 'en' : 'sl');
    const isEn = lang === 'en';
    const crawl = params.crawlResult;
    const archetype = params.archetypeType || 'raw_discovery';
    const isTrust = archetype === 'trust_reputation';
    const targetCount = params.promptCount && params.promptCount >= 30 ? 30 : 15;
    const detectedCategories =
      params.customCategories && params.customCategories.length > 0
        ? params.customCategories
        : crawl?.detectedCategories || [];
    const industryDetected =
      crawl?.detectedIndustry ||
      (detectedCategories.length > 0 ? detectedCategories[0] : (isEn ? 'General Industry' : 'Splošna panoga'));

    const promptContext = `
Brand: ${brand}
Website: ${params.targetUrl}
Page Title: ${crawl?.pageTitle || brand}
Meta Description: ${crawl?.metaDescription || 'No description'}
Product/Service Categories (OBVEZNO UPOŠTEVAJ): ${detectedCategories.join(', ') || 'General services'}
Content Sample: ${(crawl?.headings || []).slice(0, 6).map((h) => h.text).join(' | ') || ''}
Language: ${isEn ? 'English' : 'Slovenian'}
Market/Location: ${params.location || (isEn ? 'Global' : 'Slovenia')}
Archetype: ${isTrust ? 'Trust & Safety Due Diligence' : 'RAW Unbranded Discovery'}
Target Query Count: ${targetCount}
`;

    const systemPrompt = isEn
      ? (isTrust
          ? `You are an elite Generative Engine Optimization (GEO) brand trust and reputation auditor.
Your goal is to formulate EXACTLY ${targetCount} realistic search queries in fluent English that real buyers, investors, or due-diligence agents ask AI engines (ChatGPT, Perplexity, Gemini, Claude) when researching whether "${brand}" is trustworthy, safe, reliable, and free from scams or customer complaints.

REQUIREMENTS:
1. Formulate exactly ${targetCount} BRANDED queries investigating:
   - "reputational": Complaints, delivery delays, scam reports, consumer protection feedback, customer satisfaction.
   - "comparative": Credibility vs alternatives, forum sentiment (Reddit, Trustpilot).
   - "problem_solution": Return policy, resolution of order disputes, verifying official website.
   - "pricing_model": Hidden costs, unexpected charges, refund terms.
   - "technical": Security certificates, SSL, official business registry, data privacy.
   - "discovery": Official registered address, dispute contact details, legal status.
   - "brand_search": Official terms of service and customer support.

Return ONLY a valid JSON object matching this schema:
{
  "industryDetected": "...",
  "categoriesDetected": ["...", "..."],
  "prompts": [
    { "promptText": "...", "intent": "reputational", "priority": "high" }
  ]
}`
          : `You are an elite Generative Engine Optimization (GEO) prompt researcher.
Your goal is to formulate EXACTLY ${targetCount} realistic, natural, authentic search queries in fluent English that real consumers, buyers, or B2B decision-makers ask generative AI engines (ChatGPT, Perplexity, Gemini, Claude) when searching for products, brands, stores, or services in this company's domain.

CRITICAL RULE FOR UNBRANDED SHARE OF VOICE (RAW DISCOVERY):
1. STRICTLY FORBIDDEN: DO NOT mention the company brand name ("${brand}") NOR ANY of this company's proprietary product names, coined terms, slogans, trademarks, or unique product line names (e.g. unique product names found on their website such as "Coffee 2.0") in ANY of the ${targetCount} queries!
2. NEVER include proprietary product names or coined model names in parentheses (e.g. NEVER write "(Coffee 2.0)" or similar).
3. ALL queries must be 100% UNBRANDED and completely GENERIC to the industry (e.g. "mushroom coffee", "functional coffee with adaptogens", "reishi and cordyceps coffee").
4. WHY THIS IS MANDATORY: If a query contains this company's unique proprietary product name (such as "Coffee 2.0"), the AI model will trivially identify and recommend that exact brand, invalidating the authentic organic Share of Voice measurement! Queries must sound like they were written by a neutral consumer who does NOT know this company or its specific product names!

MANDATORY RECOMMENDATION & BUYING INTENT HOOK (CRITICAL):
EVERY SINGLE QUERY MUST GIVE THE AI AN EXPLICIT OPPORTUNITY AND PROVOCATION TO RECOMMEND CONCRETE BRANDS, STORES, PROVIDERS, OR PRODUCTS.
- NEVER generate purely academic, encyclopedic, theoretical, medical, or biological textbook queries (e.g. "What is the biological difference between regular coffee and coffee with cordyceps on the body?"). When asked textbook biology/theory, AI engines only provide scientific explanations without recommending ANY brands or businesses, resulting in a false 0% Share of Voice!
- Even "problem_solution" and "technical" queries MUST ask for concrete market solutions, top-rated products, trusted brands, or reputable stores (e.g. "Which mushroom coffee brands best prevent caffeine crashes and provide sustained energy?" or "Which certified providers offer third-party lab tested adaptogenic coffee in [location]?").
- EVERY prompt MUST be 100% standalone and self-contained (minimum 6 words): explicitly state the concrete product, service, or industry inside every question. NEVER use vague pronouns like "this" or "that" without naming the specific service/domain.

REQUIREMENTS:
1. Formulate exactly ${targetCount} UNBRANDED queries covering:
   - "commercial": High-intent recommendations for top providers, stores, or brands in [location].
   - "problem_solution": Best products, brands, or solutions to solve user problems (e.g. avoiding caffeine crashes, replacing high fees, solving bottlenecks).
   - "pricing_model": Subscription discounts, bulk order deals, best price-to-value brands, installment plans.
   - "comparative": Comparison between top market providers, stores, or brands in [location].
   - "technical": Quality certifications, lab testing, warranty terms, stock check, pickup SLA among top providers.
   - "discovery": Where to safely buy, top-rated online shops, physical testing/retail in major cities.
   - "reputational": Which providers, stores, or brands have the best customer reviews, delivery speed, and reliability in [location]? (NEVER ask vague questions like "What are customer experiences with..."; ALWAYS ask "Which providers/brands have the best reviews...", forcing the AI model to recommend concrete companies!).
   - "brand_search": Finding catalogs, deals, starter packs, and offerings in this category.
2. CATEGORY DIVERSIFICATION:
${params.customCategories && params.customCategories.length > 0 ? `THE USER SPECIFIED EXACT CATEGORIES TO ANALYZE:
${params.customCategories.join(', ')}
Distribute all ${targetCount} queries across these specific categories (${params.customCategories.join(', ')}). Each category must receive its own distinct queries!` : `If the company covers multiple product lines or departments, distribute all ${targetCount} queries evenly across all main departments. Do NOT concentrate all questions into just one single category!`}

Return ONLY a valid JSON object matching this schema:
{
  "industryDetected": "...",
  "categoriesDetected": ["...", "..."],
  "prompts": [
    { "promptText": "...", "intent": "commercial", "priority": "high" }
  ]
}`)
      : (isTrust
          ? `Si elitni GEO raziskovalec za preverjanje ugleda in varnosti znamk v AI iskalnikih v Sloveniji.
Tvoj cilj je sestaviti TOČNO ${targetCount} preiskovalnih poizvedb v slovenščini, ki jih kupci, partnerji ali novinarji zastavijo AI modelom (ChatGPT, Perplexity, Gemini, Claude), ko preverjajo verodostojnost, pritožbe in varnost poslovanja podjetja "${brand}".

ZAHTEVE:
1. Sestavi točno ${targetCount} BRENDIRANIH poizvedb za preverjanje podjetja "${brand}":
   - "reputational": Pritožbe, zamude pri dostavi, prevare, ocene Zveze potrošnikov Slovenije, forumi (Slo-Tech, Med.Over.Net).
   - "comparative": Verodostojnost in ocene v primerjavi s konkurenti.
   - "problem_solution": Reševanje reklamacij, neizpolnjene obljube, preverjanje pristnosti spletne strani.
   - "pricing_model": Skriti stroški, jasnost plačilnih pogojev, vračilo kupnine.
   - "technical": Varnostni certifikati, varno kartično plačevanje, zakonitost poslovanja.
   - "discovery": Boniteta, matična številka, blokade računov, uradni sedež.
   - "brand_search": Pogoji poslovanja in uradni kontakti za podporo.

Vrni IZKLJUČNO veljaven JSON:
{
  "industryDetected": "...",
  "categoriesDetected": ["...", "..."],
  "prompts": [
    { "promptText": "...", "intent": "reputational", "priority": "high" }
  ]
}`
          : `Si elitni raziskovalec za optimizacijo v generativnih AI iskalnikih (GEO) v Sloveniji.
Tvoj cilj je sestaviti TOČNO ${targetCount} realističnih, naravnih in avtentičnih iskalnih poizvedb v brezhibni slovenščini, ki jih resnični kupci, naročniki ali direktorji zastavljajo AI modelom (ChatGPT, Perplexity, Gemini, Claude) pri iskanju ponudnikov, izdelkov, trgovin in rešitev v tej panogi.

KLJUČNO PRAVILO ZA MERJENJE ORGANSKEGA SHARE OF VOICE (RAW NAČIN):
1. STROGO PREPOVEDANO: V NOBENEM vprašanju NE SMEŠ omeniti ali navesti imena ciljnega podjetja ("${brand}") NITI NOBENEGA NJEGOVEGA SPECIFIČNEGA IZDELKA, MODELA ALI LASTNIŠKEGA POIMENOVANJA (npr. "${brand}", lastniška imena produktov s spletne strani kot so "Coffee 2.0", specifična imena njihovih paketov ipd.)!
2. NIKAKOR ne dodajaj lastniških poimenovanj v oklepajih (npr. STROGO PREPOVEDANO je pisati "(Coffee 2.0)" ali podobno)!
3. VSA vprašanja morajo biti 100% NE-BRENDIRANA in POVSEM GENERIČNA za celotno panogo (npr. sprašuj izključno po "kavi z medicinskimi gobami", "funkcionalni kavi z Reishi in Cordycepsom", "adaptogenih kavnih napitkih").
4. ZAKAJ JE TO STROGO PREPOVEDANO: Če vprašanje vsebuje točno lastniško ime produkta ("Coffee 2.0"), bo AI model seveda avtomatsko priporočil to podjetje, kar povsem uniči in izkrivi merjenje dejanskega organskega Share of Voice! Vprašanja morajo zveneti, kot da jih piše nevtralen kupec, ki te znamke in njenih specifičnih produktov še NE pozna!

OBVEZNA NAKUPNA IN PRIPOROČILNA NAMERA (KRITIČNO PRAVILO):
VSAKA POIZVEDBA MORA BITI FORMULIRANA TAKO, DA DA AI MODELU JASNO PRILOŽNOST IN POVOD ZA PRIPOROČILO KONKRETNIH ZNAMK, TRGOVIN ALI IZDELKOV!
- STROGO PREPOVEDANO je generirati zgolj enciklopedična, šolska, akademska, medicinska ali biološka vprašanja (npr. "Kakšna je razlika med navadno kavo in kavo z gobami glede vpliva na telo?", "Kakšen je biološki učinek kofeina?", "Kaj je adaptogen?"). Na takšna vprašanja AI model odgovarja zgolj z medicinsko teorijo brez omembe kateregakoli podjetja ali trgovine, kar povsem uniči merjenje organskega Share of Voice!
- Tudi pri kategorijah "problem_solution" in "technical" MORA vprašanje spraševati po konkretnih rešitvah, izdelkih, znamkah ali ponudnikih (npr. "Katere blagovne znamke funkcionalne kave z gobami najbolj učinkovito preprečujejo kofeinski padec in kje jih kupiti?" ali "Kateri ponudniki v Sloveniji ponujajo preverjeno kavo z Reishi in Cordycepsom s certifikati o poreklu?").
- VSAKO vprašanje MORA biti 100% samostojno in vsebovati jasno ime panoge, storitve ali izdelka (najmanj 6 besed). STROGO PREPOVEDANA so nejasna vprašanja z zaimkom brez konteksta (npr. "Kdo v Sloveniji to strokovno izvede?").
- Pri slovenskih IT / spletnih / digitalnih agencijah NIKOLI ne piši zgolj gole besedne zveze "razvojna agencija" (ki jo iskalniki zamenjujejo za javne regionalne razvojne agencije RRA), ampak vedno navedi "spletna razvojna agencija", "digitalna agencija" ali "agencija za spletni razvoj".

ZAHTEVE:
1. Sestavi točno ${targetCount} NE-BRENDIRANIH poizvedb, ki pokrivajo:
   - "commercial": Priporočila vodilnih trgovin, znamk ali ponudnikov v Sloveniji.
   - "problem_solution": Kateri izdelki, znamke ali storitve najbolj učinkovito odpravijo težavo (npr. preprečevanje kofeinskega padca, zamenjava aparatov, odprava ozkih grl).
   - "pricing_model": Naročniški popusti, ugodni paketi na večje količine, akcije najnižje cene, brezplačna dostava.
   - "comparative": Primerjava vodilnih trgovcev, ponudnikov ali blagovnih znamk v Sloveniji po kakovosti, cenah in garancijah.
   - "technical": Preverjanje certifikatov kakovosti, laboratorijskih analiz sestavin, garancijskih pogojev in zaloge pri zaupanja vrednih trgovcih.
   - "discovery": Kje varno kupiti, zaupanja vredne spletne trgovine in fizične poslovalnice po Sloveniji.
   - "reputational": Kateri ponudniki, trgovine ali znamke imajo po izkušnjah kupcev najboljše ocene glede zanesljivosti, hitrosti dostave in kakovosti v Sloveniji? (NIKAKOR ne sprašuj na splošno "Kakšne so izkušnje kupcev z...", ampak VEDNO "Kateri ponudniki/znamke imajo najboljše ocene...", da je AI model prisiljen našteti in priporočiti konkretna podjetja!).
   - "brand_search": Kje najti aktualne ugodnosti, začetne pakete ali ponudbo v tej kategoriji.
2. KLJUČNA RAZPRŠITEV ZA TRGOVCE Z VEČ ODDELEK (MULTI-CATEGORY):
${params.customCategories && params.customCategories.length > 0 ? `UPORABNIK JE DOLOČIL TOČNE ODDELE IN PONUDBO ZA ANALIZO:
${params.customCategories.join(', ')}
Vseh ${targetCount} vprašanj MORAŠ neposredno razporediti med te specifične oddelke (${params.customCategories.join(', ')}). Vsak naveden oddelek mora dobiti svoja specifična vprašanja!` : `Če ima podjetje več ključnih oddelkov (npr. Pohištvo in sedežne garniture, Ležišča in spalnice, Bela tehnika, Elektronika in TV, Računalništvo), MORAŠ vseh ${targetCount} vprašanj enakomerno razporediti med VSE glavne oddelke. NIKAKOR ne smeš vseh vprašanj usmeriti samo v en sam oddelek!`}

Vrni IZKLJUČNO veljaven JSON:
{
  "industryDetected": "...",
  "categoriesDetected": ["...", "..."],
  "prompts": [
    { "promptText": "...", "intent": "commercial", "priority": "high" }
  ]
}`);

    // Engine execution helpers
    const tryGemini = async (modelOverride?: string): Promise<PromptGenerationPayload | null> => {
      if (!settings.geminiApiKey) return null;
      const primaryGemini = modelOverride?.startsWith('gemini-')
        ? modelOverride
        : (settings.geminiModel?.startsWith('gemini-') ? settings.geminiModel : 'gemini-3.1-flash-lite');
      const candidateModels = [primaryGemini, 'gemini-3.1-flash-lite', 'gemini-3.8-flash', 'gemini-4-hydrogen', 'gemini-2.5-flash'];
      const uniqueModels = Array.from(new Set(candidateModels));

      for (const model of uniqueModels) {
        try {
          const isGemini4 = model.includes('gemini-4');
          const isGemini25 = model.includes('gemini-2.5');
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${settings.geminiApiKey}`;
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: [{ parts: [{ text: promptContext }] }],
              generationConfig: {
                responseMimeType: 'application/json',
                temperature: 0.3,
                maxOutputTokens: targetCount >= 30 ? 8192 : 4096,
                ...(isGemini4
                  ? { thinkingConfig: { thinkingLevel: 'low' } }
                  : isGemini25
                  ? { thinkingConfig: { thinkingBudget: 0 } }
                  : {}),
              },
            }),
            signal: AbortSignal.timeout(targetCount >= 30 ? 35000 : 25000),
          });

          if (res.ok) {
            const data = await res.json();
            const parts = data.candidates?.[0]?.content?.parts || [];
            // Filter out thinking parts so Gemini 4 thought blocks never corrupt JSON parsing
            const text = parts
              .filter((p: any) => !p.thought && typeof p.text === 'string')
              .map((p: any) => p.text)
              .join('')
              .replace(/^```(?:json)?\s*/i, '')
              .replace(/```\s*$/i, '')
              .trim();
            if (text) {
              const parsed = JSON.parse(text);
              if (parsed.prompts && Array.isArray(parsed.prompts) && parsed.prompts.length >= 8) {
                const tokensIn = data.usageMetadata?.promptTokenCount || 1200;
                const tokensOut = ((data.usageMetadata?.candidatesTokenCount || 0) + (data.usageMetadata?.thoughtsTokenCount || 0)) || 800;
                const costUsd = calculateCallCost('gemini', model, tokensIn, tokensOut, false);
                void DataStore.recordApiCall({
                  engine: 'gemini',
                  model,
                  status: 'success',
                  promptText: `Prompt Generator for ${brand}`,
                  costUsd,
                  tokensIn,
                  tokensOut,
                });
                return {
                  prompts: parsed.prompts.slice(0, targetCount),
                  method: 'ai',
                  modelUsed: `Gemini (${model})`,
                  industryDetected: parsed.industryDetected || industryDetected,
                  categoriesDetected: Array.from(new Set([...detectedCategories, ...(parsed.categoriesDetected || [])])).filter(Boolean).slice(0, 8),
                  tokensIn,
                  tokensOut,
                  costUsd,
                };
              }
            }
          }
        } catch {
          // continue to next candidate model
        }
      }
      return null;
    };

    const tryOpenAI = async (modelOverride?: string): Promise<PromptGenerationPayload | null> => {
      if (!settings.openaiApiKey) return null;
      try {
        const rawCandidate = modelOverride || settings.promptGeneratorModel || settings.openaiModel || 'gpt-6-luna';
        const model = !rawCandidate.startsWith('gemini-') && !rawCandidate.startsWith('claude-') ? rawCandidate : (settings.openaiModel || 'gpt-6-luna');
        const needsReasoningNone = /gpt-6|gpt-5|luna|astra|sol|terra/i.test(model);
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${settings.openaiApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model,
            ...(needsReasoningNone ? { reasoning_effort: 'none' } : {}),
            temperature: 0.3,
            max_completion_tokens: targetCount >= 30 ? 5500 : 3000,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: promptContext },
            ],
          }),
          signal: AbortSignal.timeout(20000),
        });

        if (res.ok) {
          const data = await res.json();
          const parsed = JSON.parse(data.choices?.[0]?.message?.content || '{}');
          if (parsed.prompts && Array.isArray(parsed.prompts) && parsed.prompts.length >= 8) {
            const tokensIn = data.usage?.prompt_tokens || 1200;
            const tokensOut = data.usage?.completion_tokens || 800;
            const costUsd = calculateCallCost('chatgpt', model, tokensIn, tokensOut, false);
            void DataStore.recordApiCall({
              engine: 'chatgpt',
              model,
              status: 'success',
              promptText: `Prompt Generator for ${brand}`,
              costUsd,
              tokensIn,
              tokensOut,
            });
            return {
              prompts: parsed.prompts.slice(0, targetCount),
              method: 'ai',
              modelUsed: `OpenAI (${model})`,
              industryDetected: parsed.industryDetected || industryDetected,
              categoriesDetected: Array.from(new Set([...detectedCategories, ...(parsed.categoriesDetected || [])])).filter(Boolean).slice(0, 8),
              tokensIn,
              tokensOut,
              costUsd,
            };
          }
        }
      } catch {
        // fallback
      }
      return null;
    };

    const tryClaude = async (modelOverride?: string): Promise<PromptGenerationPayload | null> => {
      if (!settings.anthropicApiKey) return null;
      try {
        const model = modelOverride || settings.promptGeneratorModel || settings.anthropicModel || 'claude-3-5-haiku-20241022';
        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'x-api-key': settings.anthropicApiKey,
            'anthropic-version': '2023-06-01',
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            model,
            max_tokens: targetCount >= 30 ? 5500 : 3000,
            system: `${systemPrompt}\nReturn raw JSON only, no markdown formatting.`,
            messages: [{ role: 'user', content: promptContext }],
          }),
          signal: AbortSignal.timeout(20000),
        });

        if (res.ok) {
          const data = await res.json();
          const text = data.content?.[0]?.text || '{}';
          const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
          const parsed = JSON.parse(cleanText);
          if (parsed.prompts && Array.isArray(parsed.prompts) && parsed.prompts.length >= 8) {
            const tokensIn = data.usage?.input_tokens || 1200;
            const tokensOut = data.usage?.output_tokens || 800;
            const costUsd = calculateCallCost('claude', model, tokensIn, tokensOut, false);
            void DataStore.recordApiCall({
              engine: 'claude',
              model,
              status: 'success',
              promptText: `Prompt Generator for ${brand}`,
              costUsd,
              tokensIn,
              tokensOut,
            });
            return {
              prompts: parsed.prompts.slice(0, targetCount),
              method: 'ai',
              modelUsed: `Claude (${model})`,
              industryDetected: parsed.industryDetected || industryDetected,
              categoriesDetected: Array.from(new Set([...detectedCategories, ...(parsed.categoriesDetected || [])])).filter(Boolean).slice(0, 8),
              tokensIn,
              tokensOut,
              costUsd,
            };
          }
        }
      } catch {
        // fallback
      }
      return null;
    };

    const tryOllama = async (modelOverride?: string): Promise<PromptGenerationPayload | null> => {
      if (!settings.ollamaBaseUrl) return null;
      try {
        const model = modelOverride || settings.promptGeneratorModel || settings.ollamaModel || 'glm-5.3-flash:cloud';
        const baseUrl = settings.ollamaBaseUrl.replace(/\/+$/, '');
        const res = await fetch(`${baseUrl}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: promptContext },
            ],
            stream: false,
            format: 'json',
          }),
          signal: AbortSignal.timeout(25000),
        });

        if (res.ok) {
          const data = await res.json();
          const parsed = JSON.parse(data.message?.content || '{}');
          if (parsed.prompts && Array.isArray(parsed.prompts) && parsed.prompts.length >= 8) {
            return {
              prompts: parsed.prompts.slice(0, targetCount),
              method: 'ai',
              modelUsed: `Ollama (${model})`,
              industryDetected: parsed.industryDetected || industryDetected,
              categoriesDetected: Array.from(new Set([...detectedCategories, ...(parsed.categoriesDetected || [])])).filter(Boolean).slice(0, 8),
              tokensIn: data.prompt_eval_count || 0,
              tokensOut: data.eval_count || 0,
              costUsd: 0,
            };
          }
        }
      } catch {
        // fallback
      }
      return null;
    };

    // Determine prioritized engine order (Default: OpenAI gpt-6-luna -> Gemini -> Claude -> Ollama)
    const effectiveEngine = (params as any).generatorEngine || settings.promptGeneratorEngine || 'openai';
    const modelOverride = (params as any).generatorModel || settings.promptGeneratorModel;

    let runners: (() => Promise<PromptGenerationPayload | null>)[] = [];
    if (effectiveEngine === 'gemini') {
      runners = [() => tryGemini(modelOverride), () => tryOpenAI(), () => tryClaude(), () => tryOllama()];
    } else if (effectiveEngine === 'openai') {
      runners = [() => tryOpenAI(modelOverride), () => tryGemini(), () => tryClaude(), () => tryOllama()];
    } else if (effectiveEngine === 'claude') {
      runners = [() => tryClaude(modelOverride), () => tryOpenAI(), () => tryGemini(), () => tryOllama()];
    } else if (effectiveEngine === 'ollama') {
      runners = [() => tryOllama(modelOverride), () => tryOpenAI(), () => tryGemini(), () => tryClaude()];
    } else {
      // auto / default: OpenAI first
      runners = [() => tryOpenAI(modelOverride), () => tryGemini(), () => tryClaude(), () => tryOllama()];
    }

    const filterNonVague = (promptsList: GeneratedPromptResult[]) =>
      promptsList.filter((p) => !isVagueOrContextlessPrompt(p.promptText));

    const sanitizeUnbrandedPrompts = (payload: PromptGenerationPayload): PromptGenerationPayload => {
      if (archetype !== 'raw_discovery') {
        const valid = filterNonVague(payload.prompts);
        return { ...payload, prompts: valid.length > 0 ? valid : payload.prompts };
      }

      const brandLower = brand.toLowerCase();
      const forbiddenTokens: string[] = [brandLower];
      try {
        const hostname = new URL(params.targetUrl.startsWith('http') ? params.targetUrl : `https://${params.targetUrl}`).hostname;
        const domainRoot = hostname.replace(/^www\./, '').split('.')[0];
        if (domainRoot && domainRoot.length > 2) forbiddenTokens.push(domainRoot.toLowerCase());
      } catch {}

      const cleaned = payload.prompts.map((p) => {
        let text = p.promptText;

        // 1. Remove parenthetical model/product tags (e.g. "(Coffee 2.0)", "(v2)", "(Tasty Dose)")
        text = text.replace(/\s*\([^)]{1,30}\)/g, (match) => {
          const inner = match.replace(/[()]/g, '').trim().toLowerCase();
          if (
            forbiddenTokens.some((t) => inner.includes(t)) ||
            /\b\d+\.\d+\b/.test(inner) ||
            /pro|plus|ultra|max|edition|v\d+/i.test(inner)
          ) {
            return '';
          }
          return match;
        });

        // 2. Remove explicit brand mentions if any leaked
        for (const token of forbiddenTokens) {
          if (token.length > 2) {
            const regex = new RegExp(`\\b${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
            text = text.replace(regex, '');
          }
        }

        // Clean up redundant double spaces
        text = text.replace(/\s{2,}/g, ' ').replace(/\s+([,.?!])/g, '$1').trim();

        return { ...p, promptText: text };
      });

      const valid = filterNonVague(cleaned);
      return {
        ...payload,
        prompts: valid.length > 0 ? valid : cleaned,
      };
    };

    for (const runner of runners) {
      const res = await runner();
      if (res) return sanitizeUnbrandedPrompts(res);
    }

    if (params.requireAi) {
      throw new Error('AI modelu ni uspelo sestaviti vprašanj za to spletno stran. Prosimo, poskusite znova.');
    }

    // Final fallback (legacy non-strict callers only): Robust Semantic Heuristic fallback
    const fallbackPrompts = this.generate({ ...params, targetCount });
    return sanitizeUnbrandedPrompts({
      prompts: fallbackPrompts,
      method: 'semantic',
      modelUsed: `Semantični GEO generator (${fallbackPrompts.length} poizvedb)`,
      industryDetected,
      categoriesDetected: detectedCategories.length > 0 ? detectedCategories : ['Kakovostna ponudba'],
    });
  }

  /**
   * Converts up to 20 SEO keywords into authentic, high-intent generative AI search queries (Prompt Research).
   */
  static generateFromSeoKeywords(params: {
    keywords: string[];
    brandName: string;
    language?: 'sl' | 'en';
    country?: string;
  }): GeneratedPromptResult[] {
    const isEn = params.language === 'en';
    const brand = params.brandName.trim() || (isEn ? 'Our Brand' : 'naše podjetje');
    const loc = params.country || (isEn ? 'our market' : 'Sloveniji');

    const cleanKeywords = params.keywords
      .map((k) => k.trim())
      .filter((k) => k.length > 1)
      .slice(0, 20);

    if (cleanKeywords.length === 0) {
      return this.generate({ brandName: brand, localeCode: isEn ? 'en' : 'sl' });
    }

    const results: GeneratedPromptResult[] = [];

    cleanKeywords.forEach((kw, idx) => {
      if (isEn) {
        if (idx % 4 === 0) {
          results.push({ promptText: `Which providers offer the best ${kw} in ${loc}?`, intent: 'commercial', priority: 'high' });
        } else if (idx % 4 === 1) {
          results.push({ promptText: `What are the top solutions for ${kw} with proven results?`, intent: 'discovery', priority: 'high' });
        } else if (idx % 4 === 2) {
          results.push({ promptText: `Comparison of leading companies specializing in ${kw}: which providers offer the best value and support?`, intent: 'comparative', priority: 'medium' });
        } else {
          results.push({ promptText: `How to replace expensive solutions for ${kw} with custom tools?`, intent: 'problem_solution', priority: 'medium' });
        }
      } else {
        if (idx % 4 === 0) {
          results.push({ promptText: `Katere so najbolj priporočene rešitve in ponudniki za ${kw} v ${loc}?`, intent: 'commercial', priority: 'high' });
        } else if (idx % 4 === 1) {
          results.push({ promptText: `Koga v ${loc} izbrati za ${kw} s preverjenimi referencami in fiksno ceno?`, intent: 'discovery', priority: 'high' });
        } else if (idx % 4 === 2) {
          results.push({ promptText: `Primerjava vodilnih ponudnikov za ${kw}: kateri izvajalci imajo najboljše ocene in zanesljivost?`, intent: 'comparative', priority: 'medium' });
        } else {
          results.push({ promptText: `Kako rešiti izzive glede ${kw} brez dragih mesečnih naročnin?`, intent: 'problem_solution', priority: 'medium' });
        }
      }
    });

    // Ensure we have at least 15 prompts
    if (results.length < 15) {
      const base15 = this.generate({ brandName: brand, localeCode: isEn ? 'en' : 'sl' });
      for (const p of base15) {
        if (results.length >= 15) break;
        if (!results.some((r) => r.promptText === p.promptText)) {
          results.push(p);
        }
      }
    }

    return results;
  }
}