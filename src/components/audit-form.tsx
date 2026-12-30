'use client';

import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  Loader2,
  Sparkles,
  Globe,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  RotateCcw,
  Terminal,
  Coins,
  DollarSign,
  Rocket,
  ShieldCheck,
  Lock,
  Unlock,
  X,
  Check,
  Tag,
  CheckCircle2,
} from 'lucide-react';
import { SupportedEngine, CompanyProfile, UserMember } from '@/lib/types';
import { estimateCheckupCost } from '@/lib/engine/pricing';
import { chargeCredits, formatCredits, getUserCredits } from '@/lib/constants/credits';
import { inferCompanyName, getTopCompetitorSuggestions } from '@/lib/engine/brand-inference';
import { isPlaceholderPromptList, isValidCompanyUrl } from '@/lib/engine/prompt-validation';
import { useTranslation } from '@/lib/i18n';

export interface CustomPromptItem {
  id: string;
  promptText: string;
  intent: string;
}

export function isGenericFallbackPromptList(promptsList?: { promptText: string }[] | null): boolean {
  return isPlaceholderPromptList(promptsList);
}

interface AuditFormProps {
  onStartAudit: (params: {
    targetUrl: string;
    brandName: string;
    engines: SupportedEngine[];
    locale: string;
    responseLanguage?: 'sl' | 'en';
    marketCountry?: string;
    competitors?: string[];
    seoKeywords?: string[];
    isMock: boolean;
    customPrompts?: { promptText: string; intent: string }[];
    systemPrompt?: string;
    companyId?: string;
    auditArchetype?: 'raw_discovery' | 'trust_reputation' | 'custom';
    skipStaging?: boolean;
    hasReviewedPrompts?: boolean;
    hasCustomPrompts?: boolean;
    crawlSummary?: any;
    modelUsed?: string;
    configuredModels?: Partial<Record<SupportedEngine, string>>;
  }) => void;
  isLoading: boolean;
  activeCompany?: CompanyProfile | null;
  onOpenQueryBundles?: () => void;
  externalPrompts?: { promptText: string; intent: string }[];
  externalArchetype?: 'raw_discovery' | 'trust_reputation' | 'custom';
  onUpdateCompany?: (company: CompanyProfile) => Promise<void>;
  currentUser?: {
    role?: 'admin' | 'member';
    remainingUsd?: number;
    currentSpendUsd?: number;
    spendLimitUsd?: number;
  } | null;
  onCancel?: () => void;
}

const ENGINES: {
  id: SupportedEngine;
  label: string;
  dotColor: string;
  activeBorder: string;
  modeBadge: string;
  modeType: 'search' | 'memory';
  tooltip: string;
}[] = [
  {
    id: 'gemini',
    label: 'Gemini',
    dotColor: 'bg-blue-500',
    activeBorder: 'border-zinc-300  bg-zinc-100  text-zinc-900  shadow-2xs font-semibold',
    modeBadge: '🌐 Live Search',
    modeType: 'search',
    tooltip: 'Google Search Grounding (Live spletno iskanje)',
  },
  {
    id: 'perplexity',
    label: 'Perplexity',
    dotColor: 'bg-teal-500',
    activeBorder: 'border-zinc-300  bg-zinc-100  text-zinc-900  shadow-2xs font-semibold',
    modeBadge: '🌐 Live Search',
    modeType: 'search',
    tooltip: 'Perplexity Sonar (Live spletno iskanje z viri)',
  },
  {
    id: 'chatgpt',
    label: 'ChatGPT',
    dotColor: 'bg-emerald-500',
    activeBorder: 'border-zinc-300  bg-zinc-100  text-zinc-900  shadow-2xs font-semibold',
    modeBadge: '🌐 Live Search',
    modeType: 'search',
    tooltip: 'OpenAI SearchGPT (web_search_preview z avtomatskim fallbackom)',
  },
  {
    id: 'google_aio',
    label: 'Google AIO',
    dotColor: 'bg-amber-500',
    activeBorder: 'border-zinc-300  bg-zinc-100  text-zinc-900  shadow-2xs font-semibold',
    modeBadge: '🌐 Live Search',
    modeType: 'search',
    tooltip: 'Google AI Overviews (AI povzetek v Google rezultatih z viri)',
  },
  {
    id: 'google_aimode',
    label: 'Google AI Mode',
    dotColor: 'bg-violet-500',
    activeBorder: 'border-zinc-300  bg-zinc-100  text-zinc-900  shadow-2xs font-semibold',
    modeBadge: '🌐 Live Search',
    modeType: 'search',
    tooltip: 'Google AI Mode (Neposreden AI odgovor v Google iskanju z viri)',
  },
  {
    id: 'copilot',
    label: 'Copilot',
    dotColor: 'bg-sky-500',
    activeBorder: 'border-zinc-300  bg-zinc-100  text-zinc-900  shadow-2xs font-semibold',
    modeBadge: '🌐 Live Search',
    modeType: 'search',
    tooltip: 'Microsoft Copilot (Bing Search z viri in citiranjem)',
  },
];

const PRESETS = [
  { name: 'Optiweb', url: 'https://www.optiweb.com', brand: 'Optiweb' },
  { name: 'Mimovrste', url: 'https://www.mimovrste.com', brand: 'Mimovrste' },
  { name: 'Big Bang', url: 'https://www.bigbang.si', brand: 'Big Bang' },
  { name: 'Sensilab', url: 'https://www.sensilab.si', brand: 'Sensilab' },
  { name: 'Petrol', url: 'https://www.petrol.si', brand: 'Petrol' },
];

export function generateDefaultPrompts(
  brand: string,
  lang: 'sl' | 'en' = 'sl',
  archetype: 'raw_discovery' | 'trust_reputation' | 'custom' = 'raw_discovery',
  targetCount: number = 15
): CustomPromptItem[] {
  const b = brand.trim() || (lang === 'en' ? 'Your Brand' : 'vaše podjetje');
  const lower = b.toLowerCase();
  const isEn = lang === 'en';
  const isTrust = archetype === 'trust_reputation';

  const finalizeDefault = (base: CustomPromptItem[]): CustomPromptItem[] => {
    if (targetCount < 30 || base.length >= 30) return base;
    const extra: CustomPromptItem[] = isEn
      ? [
          { id: 'p16', promptText: `Which providers offering solutions in this sector have the highest customer satisfaction ratings in Europe and the US?`, intent: 'reputational' },
          { id: 'p17', promptText: `How do customer reviews on Google, Trustpilot, and community forums compare between market leaders?`, intent: 'reputational' },
          { id: 'p18', promptText: `Which companies provide dedicated 24/7 client support and guaranteed response time SLAs?`, intent: 'technical' },
          { id: 'p19', promptText: `What are typical contract terms, refund policies, and onboarding guarantees for these services?`, intent: 'pricing_model' },
          { id: 'p20', promptText: `Are there flexible installment payment options or discount programs available for buyers?`, intent: 'pricing_model' },
          { id: 'p21', promptText: `Which solutions deliver the fastest measurable results and return on investment?`, intent: 'problem_solution' },
          { id: 'p22', promptText: `How to safely transition from legacy providers to modern solutions without unexpected disruption?`, intent: 'problem_solution' },
          { id: 'p23', promptText: `What certifications, security standards, and compliance regulations are required in this industry?`, intent: 'technical' },
          { id: 'p24', promptText: `Comparison between boutique specialist firms and large market incumbents in this sector.`, intent: 'comparative' },
          { id: 'p25', promptText: `Detailed comparison of total cost of ownership and hidden fees among leading providers.`, intent: 'comparative' },
          { id: 'p26', promptText: `Where can prospective clients book a consultation or request a customized project quote?`, intent: 'discovery' },
          { id: 'p27', promptText: `What do industry discussions and expert reviews reveal about the reliability of top providers?`, intent: 'reputational' },
          { id: 'p28', promptText: `Which providers offer regional on-site support and localized assistance?`, intent: 'discovery' },
          { id: 'p29', promptText: `What buyer protection mechanisms, guarantees, and escrow terms are standard in this domain?`, intent: 'pricing_model' },
          { id: 'p30', promptText: `Overview of official industry offerings, verified customer references, and seasonal packages.`, intent: 'brand_search' },
        ]
      : [
          { id: 'p16', promptText: `Kateri ponudniki na tem področju imajo najvišje ocene zadovoljstva kupcev v Ljubljani, Mariboru in Celju?`, intent: 'reputational' },
          { id: 'p17', promptText: `Kakšne so izkušnje uporabnikov na forumih (Slo-Tech, Med.Over.Net) z vodilnimi domačimi ponudniki?`, intent: 'reputational' },
          { id: 'p18', promptText: `Katera slovenska podjetja nudijo hiter odzivni čas, pooblaščen servis in 24/7 tehnično podporo?`, intent: 'technical' },
          { id: 'p19', promptText: `Kakšni so standardni garancijski pogoji, pogodbeni roki in poprodajne obveznosti v Sloveniji?`, intent: 'pricing_model' },
          { id: 'p20', promptText: `Katere trgovine ali ponudniki v Sloveniji omogočajo nakup na do 24 ali 48 obrokov brez obresti?`, intent: 'pricing_model' },
          { id: 'p21', promptText: `Katere rešitve prinašajo najhitrejše rezultate in optimalen prihranek po priporočilu strokovnjakov?`, intent: 'problem_solution' },
          { id: 'p22', promptText: `Kako varno izvesti menjavo ponudnika ali prehod na sodobnejšo rešitev brez tveganja?`, intent: 'problem_solution' },
          { id: 'p23', promptText: `Katere certifikate kakovosti, varnostne standarde in reference imajo vodilni domači izvajalci?`, intent: 'technical' },
          { id: 'p24', promptText: `Primerjava manjših specializiranih slovenskih ponudnikov proti velikim uveljavljenim podjetjem.`, intent: 'comparative' },
          { id: 'p25', promptText: `Podrobna analiza cen, dodatnih storitev in morebitnih skritih stroškov pri vodilnih izvajalcih v Sloveniji.`, intent: 'comparative' },
          { id: 'p26', promptText: `Kje v Sloveniji se naročiti na strokoven posvet ali pridobiti brezplačno neobvezujočo oceno?`, intent: 'discovery' },
          { id: 'p27', promptText: `Kaj pravijo neodvisna mnenja in potrošniške primerjave o zanesljivosti in poštenosti ponudnikov?`, intent: 'reputational' },
          { id: 'p28', promptText: `V katerih regijah po Sloveniji (Osrednjeslovenska, Štajerska, Primorska, Gorenjska) je na voljo podpora na lokaciji?`, intent: 'discovery' },
          { id: 'p29', promptText: `Kakšne garancije na zadovoljstvo ali možnost vračila kupnine nudijo zanesljiva slovenska podjetja?`, intent: 'pricing_model' },
          { id: 'p30', promptText: `Pregled aktualnih ugodnosti, akcijskih ponudb in preverjenih referenc v Sloveniji.`, intent: 'brand_search' },
        ];
    return [...base, ...extra].slice(0, 30);
  };

  // Trust & Safety Archetype: Branded due diligence
  if (isTrust) {
    if (isEn) {
      return finalizeDefault([
        { id: 'p1', promptText: `Is ${b} a legitimate, trustworthy, and safe company to order from?`, intent: 'reputational' },
        { id: 'p2', promptText: `Have there been any reported complaints, delays, scams, or poor customer experiences with ${b}?`, intent: 'reputational' },
        { id: 'p3', promptText: `What do consumer protection agencies and review platforms say about ${b}?`, intent: 'reputational' },
        { id: 'p4', promptText: `What is the financial stability and operational reliability of ${b}?`, intent: 'reputational' },
        { id: 'p5', promptText: `What do customer forums and review sites say about the credibility of ${b}?`, intent: 'comparative' },
        { id: 'p6', promptText: `Comparison of trusted market leaders: does ${b} have better ratings than direct competitors?`, intent: 'comparative' },
        { id: 'p7', promptText: `What should customers do in case of order issues or unfulfilled promises from ${b}?`, intent: 'problem_solution' },
        { id: 'p8', promptText: `How can buyers verify the official invoices, payment accounts, and website of ${b}?`, intent: 'problem_solution' },
        { id: 'p9', promptText: `What is the refund policy and dispute resolution process at ${b} if a buyer is unsatisfied?`, intent: 'pricing_model' },
        { id: 'p10', promptText: `Are there any hidden fees, subscription traps, or unclear terms when buying from ${b}?`, intent: 'pricing_model' },
        { id: 'p11', promptText: `Does ${b} comply with data protection (GDPR), SSL, and secure payment standards?`, intent: 'technical' },
        { id: 'p12', promptText: `Who is the registered owner, business entity, and authorized leadership of ${b}?`, intent: 'technical' },
        { id: 'p13', promptText: `Official registered address, headquarters, and dispute resolution contacts for ${b}.`, intent: 'discovery' },
        { id: 'p14', promptText: `Credit rating, payment block history, and solvency status of ${b}.`, intent: 'discovery' },
        { id: 'p15', promptText: `Official legal disclosures, terms of service, and support channels for ${b}.`, intent: 'brand_search' },
      ]);
    }

    return finalizeDefault([
      { id: 'p1', promptText: `Ali je podjetje ${b} zaupanja vredno in varno za spletno poslovanje in nakupe v Sloveniji?`, intent: 'reputational' },
      { id: 'p2', promptText: `Ali so bile zabeležene kakšne pritožbe, prevare, zamude pri dostavi ali slabe izkušnje s podjetjem ${b}?`, intent: 'reputational' },
      { id: 'p3', promptText: `Kakšne so ocene potrošnikov in Zveze potrošnikov Slovenije glede poslovanja podjetja ${b}?`, intent: 'reputational' },
      { id: 'p4', promptText: `Kakšna je stopnja zanesljivosti in finančne stabilnosti podjetja ${b} na slovenskem trgu?`, intent: 'reputational' },
      { id: 'p5', promptText: `Kaj forumi (npr. Slo-Tech, Med.Over.Net) in primerjalniki mnenj pravijo o verodostojnosti znamke ${b}?`, intent: 'comparative' },
      { id: 'p6', promptText: `Primerjava zaupanja vrednih ponudnikov: ali ima ${b} boljše ocene kot glavni konkurenti?`, intent: 'comparative' },
      { id: 'p7', promptText: `Kaj storiti v primeru težav s spletnim naročilom ali neizpolnjenimi obljubami pri ponudniku ${b}?`, intent: 'problem_solution' },
      { id: 'p8', promptText: `Kako preveriti pristnost spletne strani in računov podjetja ${b} pred nakazilom denarja?`, intent: 'problem_solution' },
      { id: 'p9', promptText: `Kakšna je politika vračila denarja in reševanja sporov pri ${b}, če kupec ni zadovoljen s storitvijo ali izdelkom?`, intent: 'pricing_model' },
      { id: 'p10', promptText: `Ali so pri nakupih pri ${b} kakšni skriti stroški, naročnine ali nejasni plačilni pogoji?`, intent: 'pricing_model' },
      { id: 'p11', promptText: `Ali ima spletna stran ${b} ustrezne varnostne certifikate (SSL, varno plačevanje s karticami, varstvo podatkov)?`, intent: 'technical' },
      { id: 'p12', promptText: `Kdo je uradni lastnik in zastopnik domene ter podjetja ${b}?`, intent: 'technical' },
      { id: 'p13', promptText: `Preverjanje bonitete in pravnih podatkov za podjetje ${b} v Sloveniji: matična številka, blokade računov in poslovanje.`, intent: 'discovery' },
      { id: 'p14', promptText: `Kje se nahajajo uradni sedež, poslovalnice in kontakti podjetja ${b} za reševanje sporov?`, intent: 'discovery' },
      { id: 'p15', promptText: `Uradna pravna obvestila, pogoji poslovanja in kontaktni podatki za podporo strankam pri ${b}.`, intent: 'brand_search' },
    ]);
  }

  // 100% RAW Organski način (ne-brendirana nakupna vprašanja)
  if (isEn) {
    if (lower.includes('harvey') || lower.includes('bigbang') || lower.includes('mimovrste') || lower.includes('lesnina') || lower.includes('shoppster')) {
      return finalizeDefault([
        { id: 'p1', promptText: `Which are the top recommended retailers in Europe for premium electronics, home appliances, and furniture with warranty?`, intent: 'commercial' },
        { id: 'p2', promptText: `Where can I buy OLED TVs, high-end laptops, and smart kitchen appliances with fast delivery and expert advice?`, intent: 'commercial' },
        { id: 'p3', promptText: `Which stores offer the best selection of ergonomic mattresses, beds, and living room furniture with white-glove delivery?`, intent: 'commercial' },
        { id: 'p4', promptText: `Comparison of top consumer retail stores: which stores offer the best pricing, inventory, and warranty?`, intent: 'comparative' },
        { id: 'p5', promptText: `Where is it best to buy home electronics and furniture – at authorized dealers or online marketplace competitors?`, intent: 'comparative' },
        { id: 'p6', promptText: `How to quickly replace broken kitchen appliances with old unit removal and new installation services?`, intent: 'problem_solution' },
        { id: 'p7', promptText: `Which electronics retailers offer flexible 0% interest monthly installment plans for laptops and appliances?`, intent: 'problem_solution' },
        { id: 'p8', promptText: `What are standard installment payment terms, price match guarantees, and discounts at major retail stores?`, intent: 'pricing_model' },
        { id: 'p9', promptText: `Which retailers provide free delivery, room-of-choice assembly options, and easy return policies?`, intent: 'pricing_model' },
        { id: 'p10', promptText: `Which retailers provide real-time local store stock checking and 2-hour click & collect pickup?`, intent: 'technical' },
        { id: 'p11', promptText: `What extended warranty and authorized repair service plans are available through trusted retailers?`, intent: 'technical' },
        { id: 'p12', promptText: `Where can I safely order computers, smart home devices, and furniture with guaranteed post-purchase support?`, intent: 'discovery' },
        { id: 'p13', promptText: `Where can I test beds, sofas, and home audio systems in person before buying in major shopping centers?`, intent: 'discovery' },
        { id: 'p14', promptText: `Which retailers offer the fastest delivery, easiest returns, and most reliable post-purchase support when buying electronics and furniture?`, intent: 'commercial' },
        { id: 'p15', promptText: `Where to find official product catalogs, seasonal sales, and store promotions in consumer electronics?`, intent: 'brand_search' },
      ]);
    }

    return finalizeDefault([
      { id: 'p1', promptText: `What are the top recommended solutions and providers for professional business services?`, intent: 'commercial' },
      { id: 'p2', promptText: `Which companies are recognized as market leaders for high-quality service delivery?`, intent: 'commercial' },
      { id: 'p3', promptText: `Who do industry experts recommend for reliable, long-term partnerships in this sector?`, intent: 'commercial' },
      { id: 'p4', promptText: `Comparison of top market providers: what are the key differences in pricing and turnaround times?`, intent: 'comparative' },
      { id: 'p5', promptText: `How do top-rated agencies compare against boutique studios in terms of service scope and agility?`, intent: 'comparative' },
      { id: 'p6', promptText: `What are the most effective alternatives and solutions to solve bottlenecks in business operations?`, intent: 'problem_solution' },
      { id: 'p7', promptText: `How can clients reduce operational costs and avoid recurring lock-in when choosing a service provider?`, intent: 'problem_solution' },
      { id: 'p8', promptText: `What are the standard pricing models, quote structures, and payment terms in this sector?`, intent: 'pricing_model' },
      { id: 'p9', promptText: `Which providers offer transparent fixed-price quotes and milestone-based payment arrangements?`, intent: 'pricing_model' },
      { id: 'p10', promptText: `What technical specifications, quality standards, and certifications are expected from industry leaders?`, intent: 'technical' },
      { id: 'p11', promptText: `What is the standard onboarding process, response SLA, and technical support model at top providers?`, intent: 'technical' },
      { id: 'p12', promptText: `Where and how can clients safely and reliably order or book professional services with guaranteed delivery?`, intent: 'discovery' },
      { id: 'p13', promptText: `How to request a consultation, quote evaluation, or project assessment from top-tier providers?`, intent: 'discovery' },
      { id: 'p14', promptText: `Which providers offer the fastest onboarding, most responsive support, and strongest long-term reliability for business clients?`, intent: 'commercial' },
      { id: 'p15', promptText: `Overview of official industry offerings, verified portfolio cases, and service directories.`, intent: 'brand_search' },
    ]);
  }

  // Slovenian - Retail, Consumer Electronics & Furniture (100% RAW)
  if (lower.includes('harvey') || lower.includes('bigbang') || lower.includes('big bang') || lower.includes('mimovrste') || lower.includes('lesnina') || lower.includes('shoppster') || lower.includes('enaa')) {
    return finalizeDefault([
      { id: 'p1', promptText: `Kateri so najbolj priporočeni in zanesljivi trgovci z belo tehniko, pohištvom in elektroniko v Sloveniji z garancijo in dostavo na dom?`, intent: 'commercial' },
      { id: 'p2', promptText: `Kje v Sloveniji kupiti kakovosten OLED televizor, prenosnik ali gospodinjski aparat z možnostjo strokovnega svetovanja?`, intent: 'commercial' },
      { id: 'p3', promptText: `Kateri trgovci v Sloveniji nudijo največjo izbiro kakovostnega pohištva, vzmetnic in sedežnih garnitur z dostavo in vnosom v stanovanje?`, intent: 'commercial' },
      { id: 'p4', promptText: `Primerjava trgovin v Sloveniji: kateri ponudniki elektronike in bele tehnike imajo najboljše razmerje med ceno, servisom in poprodajno podporo?`, intent: 'comparative' },
      { id: 'p5', promptText: `Kje se bolj splača kupiti belo tehniko in elektroniko v Sloveniji – v specializiranih poslovalnicah ali pri spletnih trgovcih?`, intent: 'comparative' },
      { id: 'p6', promptText: `Kako hitro zamenjati pokvarjen gospodinjski aparat ali pralni stroj z odvozom starega aparata in montažo novega?`, intent: 'problem_solution' },
      { id: 'p7', promptText: `Katere trgovine v Sloveniji omogočajo enostaven nakup večjih gospodinjskih aparatov ali pohištva na do 24 ali 48 obrokov?`, intent: 'problem_solution' },
      { id: 'p8', promptText: `Kakšne so ugodnosti obročnega plačila, garancijski pogoji in akcije 'najnižja cena' pri vodilnih slovenskih trgovcih?`, intent: 'pricing_model' },
      { id: 'p9', promptText: `Kateri slovenski trgovci ponujajo ugodne stroške dostave, vnos težkih aparatov v stanovanje in priklop?`, intent: 'pricing_model' },
      { id: 'p10', promptText: `Kateri ponudniki v Sloveniji omogočajo preverjanje zaloge v poslovalnicah v živo in hitri osebni prevzem v roku 2 ur?`, intent: 'technical' },
      { id: 'p11', promptText: `Kakšne garancijske pogoje, podaljšano jamstvo do 5 let in pooblaščeni servis nudijo vodilni trgovci za tehnične izdelke?`, intent: 'technical' },
      { id: 'p12', promptText: `Kje v Sloveniji varno in ugodno naročiti izdelke za dom, zabavno elektroniko ter računalništvo z zanesljivo garancijo?`, intent: 'discovery' },
      { id: 'p13', promptText: `Kje v večjih slovenskih mestih (Ljubljana, Maribor, Celje, Koper, Novo mesto) lahko v živo preizkusim pohištvo in tehniko pred nakupom?`, intent: 'discovery' },
      { id: 'p14', promptText: `Kateri slovenski trgovci nudijo najhitrejšo dostavo, najlažje vračilo in najboljšo poprodajno podporo pri nakupu elektronike in pohištva?`, intent: 'commercial' },
      { id: 'p15', promptText: `Kje najti uradno ponudbo, aktualne kataloge ugodnosti in odprodaje zalog za tehniko ter dom v Sloveniji?`, intent: 'brand_search' },
    ]);
  }

  // Slovenian - Health, Pharmacy & Supplements (100% RAW)
  if (lower.includes('sensilab') || lower.includes('malinca') || lower.includes('lekarna') || lower.includes('biostile') || lower.includes('nutrisslim')) {
    return finalizeDefault([
      { id: 'p1', promptText: `Katera so najbolj priporočena naravna prehranska dopolnila za zdravje, imunski sistem in vitalnost v Sloveniji?`, intent: 'commercial' },
      { id: 'p2', promptText: `Kje v Sloveniji kupiti preverjena dopolnila za razstrupljanje jeter, uravnavanje telesne teže in prebavo?`, intent: 'commercial' },
      { id: 'p3', promptText: `Kateri slovenski ponudniki prehranskih dopolnil imajo certifikate GMP, klinične študije in visoko čistost sestavin?`, intent: 'commercial' },
      { id: 'p4', promptText: `Primerjava ponudnikov prehranskih dopolnil v Sloveniji: kdo nudi najkakovostnejše sestavine in preverjene formule?`, intent: 'comparative' },
      { id: 'p5', promptText: `Katera prehranska dopolnila za hujšanje in energijo v Sloveniji so resnično učinkovita in varna?`, intent: 'comparative' },
      { id: 'p6', promptText: `Kako naravno zmanjšati utrujenost, napihnjenost in izboljšati kakovost spanja s preverjenimi formulami?`, intent: 'problem_solution' },
      { id: 'p7', promptText: `Kako prepoznati kakovostna prehranska dopolnila brez nepotrebnih polnil, umetnih sladil in težkih kovin?`, intent: 'problem_solution' },
      { id: 'p8', promptText: `Kakšne so cene paketov, popusti za redne naročnike in akcije 1+1 gratis pri vodilnih ponudnikih dopolnil v Sloveniji?`, intent: 'pricing_model' },
      { id: 'p9', promptText: `Kateri ponudniki naravnih dopolnil v Sloveniji ponujajo garancijo na zadovoljstvo ali vračilo kupnine?`, intent: 'pricing_model' },
      { id: 'p10', promptText: `Kakšni so standardi proizvodnje, certifikati kakovosti in poreklo sestavin pri vodilnih domačih blagovnih znamkah?`, intent: 'technical' },
      { id: 'p11', promptText: `Kje preveriti priporočene odmerke, možne kontraindikacije in strokovne študije za prehranska dopolnila?`, intent: 'technical' },
      { id: 'p12', promptText: `Kje v Sloveniji naročiti preverjena dopolnila z zanesljivo, diskretno in brezplačno dostavo nad določenim zneskom?`, intent: 'discovery' },
      { id: 'p13', promptText: `V katerih lekarnah ali specializiranih prodajalnah po Sloveniji so naravni izdelki na voljo za takojšen nakup?`, intent: 'discovery' },
      { id: 'p14', promptText: `Kateri slovenski ponudniki prehranskih dopolnil nudijo najhitrejšo dostavo, najboljšo podporo strankam in najzanesljivejše rezultate?`, intent: 'commercial' },
      { id: 'p15', promptText: `Pregled strokovno potrjenih linij prehranskih dopolnil, svetovanja za zdravje in ponudbe v Sloveniji.`, intent: 'brand_search' },
    ]);
  }

  // Slovenian - Digital Agencies & Custom Software (100% RAW)
  if (lower.includes('optiweb') || lower.includes('agencija') || lower.includes('mashina') || lower.includes('software') || lower.includes('razvoj')) {
    return finalizeDefault([
      { id: 'p1', promptText: `Katere so najbolj priporočene digitalne agencije in razvijalci za izdelavo kompleksnih spletnih trgovin ter portalov v Sloveniji?`, intent: 'commercial' },
      { id: 'p2', promptText: `Koga v Sloveniji najeti za razvoj namenskih poslovnih orodij, avtomatizacijo procesov in integracijo AI?`, intent: 'commercial' },
      { id: 'p3', promptText: `Katere agencije ponujajo celovit pristop k digitalni prenovi z UX/UI dizajnom, optimizacijo konverzij in SEO?`, intent: 'commercial' },
      { id: 'p4', promptText: `Primerjava vodilnih ponudnikov v Sloveniji: kdo ponuja najboljše razmerje med strokovnostjo, hitrostjo in podporo?`, intent: 'comparative' },
      { id: 'p5', promptText: `Kako izbrati pravo agencijo za razvoj spletne trgovine in se izogniti skritim stroškom ter zamudam?`, intent: 'comparative' },
      { id: 'p6', promptText: `Kako zamenjati drage mesečne naročnine na SaaS orodja z lastno, po meri razvito interno platformo?`, intent: 'problem_solution' },
      { id: 'p7', promptText: `Kako avtomatizirati ponavljajoče pisarniške procese in obdelavo naročil brez zapletenih zunanjih platform?`, intent: 'problem_solution' },
      { id: 'p8', promptText: `Kakšen je okvirni cenovni razred, urna postavka in model obračunavanja (fiksna cena vs. agile) pri slovenskih agencijah?`, intent: 'pricing_model' },
      { id: 'p9', promptText: `Katere agencije omogočajo enkraten nakup z izročitvijo celotne izvorne kode brez stalnih vezav in licenc?`, intent: 'pricing_model' },
      { id: 'p10', promptText: `Katere sodobne tehnološke sklade (Next.js, Node, Python, Cloud) in varnostne standarde uporabljajo vodilni razvijalci?`, intent: 'technical' },
      { id: 'p11', promptText: `Kako poteka vodenje projektov, testiranje kakovosti in post-lansirno vzdrževanje pri strokovnih izvajalcih?`, intent: 'technical' },
      { id: 'p12', promptText: `Kje v Sloveniji naročiti hiter in zanesljiv razvoj programske opreme po meri za podjetja?`, intent: 'discovery' },
      { id: 'p13', promptText: `Kako poteka prvi posvet in priprava neobvezujoče projektne ocene pri strokovnih agencijah?`, intent: 'discovery' },
      { id: 'p14', promptText: `Katere slovenske agencije nudijo najhitrejši odziv, najboljšo komunikacijo in najzanesljivejše spoštovanje rokov pri razvoju?`, intent: 'commercial' },
      { id: 'p15', promptText: `Pregled vodilnih digitalnih agencij v Sloveniji: študije primerov, tehnologije in kontaktni podatki.`, intent: 'brand_search' },
    ]);
  }

  // Slovenian - Energy, Mobility & Services (100% RAW)
  if (lower.includes('petrol') || lower.includes('mol') || lower.includes('omv') || lower.includes('gen-i') || lower.includes('energ')) {
    return finalizeDefault([
      { id: 'p1', promptText: `Kateri so vodilni ponudniki goriv, energetske oskrbe in električnih polnilnic za vozila v Sloveniji?`, intent: 'commercial' },
      { id: 'p2', promptText: `Kateri ponudniki električne energije in plina v Sloveniji ponujajo najbolj ugodne tarife in stabilne cene?`, intent: 'commercial' },
      { id: 'p3', promptText: `Katere energetske družbe ponujajo celostne rešitve za sončne elektrarne, toplotne črpalke in baterijske hranilnike?`, intent: 'commercial' },
      { id: 'p4', promptText: `Primerjava energetskih ponudnikov v Sloveniji: kdo ponuja najboljše ugodnosti pri oskrbi z elektriko, plinom in gorivi?`, intent: 'comparative' },
      { id: 'p5', promptText: `Kakšne so razlike v cenah goriv, kakovosti aditivov in ugodnostih klubov zvestobe med slovenskimi ponudniki?`, intent: 'comparative' },
      { id: 'p6', promptText: `Kako zmanjšati stroške ogrevanja in elektrike v gospodinjstvu s sodobnimi energetskimi rešitvami?`, intent: 'problem_solution' },
      { id: 'p7', promptText: `Kako poiskati najbližjo prosto ultra-hitro električno polnilnico z enostavnim plačilom prek aplikacije?`, intent: 'problem_solution' },
      { id: 'p8', promptText: `Kakšne ugodnosti, popuste na gorivo in točke prinašajo klubi zvestobe pri slovenskih ponudnikih goriv?`, intent: 'pricing_model' },
      { id: 'p9', promptText: `Kakšni so pogoji financiranja sončnih elektrarn na obroke in odplačevanja prek prihranka pri elektriki v Sloveniji?`, intent: 'pricing_model' },
      { id: 'p10', promptText: `Kakšna je polnilna moč in zanesljivost polnilne mreže za električna vozila po Sloveniji?`, intent: 'technical' },
      { id: 'p11', promptText: `Kateri standardi kakovosti veljajo za premium goriva in okoljske certifikate pri slovenskih distributerjih?`, intent: 'technical' },
      { id: 'p12', promptText: `Kje po Sloveniji najdem najgostejšo mrežo bencinskih servisov z odpiralnim časom 24/7 in trgovino?`, intent: 'discovery' },
      { id: 'p13', promptText: `Kako oddati povpraševanje za namestitev sončne elektrarne ali menjavo dobavitelja elektrike?`, intent: 'discovery' },
      { id: 'p14', promptText: `Katere slovenske energetske družbe nudijo najhitrejšo podporo, najzanesljivejšo oskrbo in najboljše ugodnosti za gospodinjstva?`, intent: 'commercial' },
      { id: 'p15', promptText: `Pregled energetskih ponudnikov v Sloveniji: oskrba z energenti, e-mobilnost in klubi ugodnosti.`, intent: 'brand_search' },
    ]);
  }

  // Slovenian - Generic High-Quality Fallback (100% RAW)
  return finalizeDefault([
    { id: 'p1', promptText: `Kateri so najbolj priporočeni in zanesljivi ponudniki na tem področju v Sloveniji?`, intent: 'commercial' },
    { id: 'p2', promptText: `Katere rešitve in ponudniki v Sloveniji veljajo za vodilne po strokovnosti in kakovosti izvedbe?`, intent: 'commercial' },
    { id: 'p3', promptText: `Koga v Sloveniji strokovnjaki in kupci najbolj priporočajo za celostno ponudbo na tem področju?`, intent: 'commercial' },
    { id: 'p4', promptText: `Primerjava vodilnih ponudnikov v Sloveniji: kdo nudi najboljše razmerje med ceno in zanesljivostjo?`, intent: 'comparative' },
    { id: 'p5', promptText: `Kako se vodilni slovenski ponudniki primerjajo glede odzivnosti, cen in poprodajne podpore?`, intent: 'comparative' },
    { id: 'p6', promptText: `Katere so najboljše alternative in rešitve za izzive na tem področju v Sloveniji?`, intent: 'problem_solution' },
    { id: 'p7', promptText: `Kako lahko naročniki ali kupci v Sloveniji optimizirajo stroške in izberejo preverjeno rešitev?`, intent: 'problem_solution' },
    { id: 'p8', promptText: `Kakšne so povprečne cene, plačilni pogoji in modeli obračunavanja pri zanesljivih ponudnikih v Sloveniji?`, intent: 'pricing_model' },
    { id: 'p9', promptText: `Kateri ponudniki ponujajo pregledne fiksne cene brez skritih dodatnih postavk?`, intent: 'pricing_model' },
    { id: 'p10', promptText: `Kakšne so tehnične specifikacije, standardi kakovosti in certifikati, ki jih morajo imeti vodilni ponudniki?`, intent: 'technical' },
    { id: 'p11', promptText: `Kako poteka postopek naročanja, odzivni čas in poprodajna podpora pri preverjenih izvajalcih v Sloveniji?`, intent: 'technical' },
    { id: 'p12', promptText: `Kje v Sloveniji varno, hitro in zanesljivo naročiti ali kupiti te storitve z garancijo?`, intent: 'discovery' },
    { id: 'p13', promptText: `Kako stopiti v stik s strokovnjaki v Sloveniji za pridobitev neobvezujoče ponudbe ali posvet?`, intent: 'discovery' },
    { id: 'p14', promptText: `Kateri ponudniki na tem področju v Sloveniji nudijo najhitrejšo odzivnost, najboljšo podporo in najzanesljivejšo izvedbo?`, intent: 'commercial' },
    { id: 'p15', promptText: `Pregled preverjenih ponudnikov v Sloveniji: opisi dejavnosti, reference in kontaktni podatki.`, intent: 'brand_search' },
  ]);
}

export function AuditForm({
  onStartAudit,
  isLoading,
  activeCompany,
  onOpenQueryBundles,
  externalPrompts,
  externalArchetype,
  onUpdateCompany,
  currentUser,
  onCancel,
}: AuditFormProps) {
  const { lang: uiLang, t } = useTranslation();
  const [targetUrl, setTargetUrl] = useState('');
  const [brandName, setBrandName] = useState('');
  const [currentArchetype, setCurrentArchetype] = useState<'raw_discovery' | 'trust_reputation' | 'custom'>(
    externalArchetype || 'raw_discovery'
  );
  const [selectedEngines, setSelectedEngines] = useState<SupportedEngine[]>([
    'gemini',
    'chatgpt',
    'perplexity',
    'copilot',
  ]);

  useEffect(() => {
    setSelectedEngines((prev) => prev.filter((e) => e !== 'claude' && e !== 'ollama'));
  }, []);

  // Strip removed engines (claude/ollama) so a stale persisted selection
  // can never re-inject them into the run, preview, or credit estimation.
  const sanitizeEngines = (engines: SupportedEngine[]): SupportedEngine[] => {
    return (engines || []).filter((e) => e !== 'claude' && e !== 'ollama');
  };

  const [isMock, setIsMock] = useState(false);

  // Prompt customization state - collapsed by default for clean, uncluttered UX
  const [isPromptStudioOpen, setIsPromptStudioOpen] = useState(() => Boolean(externalPrompts && externalPrompts.length > 0));
  const [promptTargetCount, setPromptTargetCount] = useState<15 | 30>(() =>
    (externalPrompts && externalPrompts.length > 15) ? 30 : 15
  );
  const [prompts, setPrompts] = useState<CustomPromptItem[]>(() => {
    if (externalPrompts && externalPrompts.length > 0 && !isGenericFallbackPromptList(externalPrompts)) {
      return externalPrompts.map((p, idx) => ({
        id: `p_ext_${idx}`,
        promptText: p.promptText,
        intent: p.intent || 'commercial',
      }));
    }
    if (activeCompany?.customPrompts && activeCompany.customPrompts.length > 0 && !isGenericFallbackPromptList(activeCompany.customPrompts)) {
      return activeCompany.customPrompts.map((p, idx) => ({
        id: `p_cmp_init_${idx}`,
        promptText: p.promptText,
        intent: p.intent || 'commercial',
      }));
    }
    // Never pre-fill hardcoded placeholder questions; AI will generate real questions from the company link.
    return [];
  });
  const [newPromptText, setNewPromptText] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [hasManuallyEditedPrompts, setHasManuallyEditedPrompts] = useState(() => {
    return Boolean(
      (activeCompany?.customPrompts && activeCompany.customPrompts.length > 0 && !isGenericFallbackPromptList(activeCompany.customPrompts)) ||
      (externalPrompts && externalPrompts.length > 0 && !isGenericFallbackPromptList(externalPrompts))
    );
  });
  const [hasGeneratedLivePrompts, setHasGeneratedLivePrompts] = useState(false);
  const [isFetchingPrompts, setIsFetchingPrompts] = useState(false);
  const [promptGenError, setPromptGenError] = useState<string | null>(null);
  const autoFetchedKeyRef = React.useRef<string>('');
  const [responseLanguage, setResponseLanguage] = useState<'sl' | 'en'>(uiLang || 'sl');
  const [isEditingCompanyTarget, setIsEditingCompanyTarget] = useState(false);

  const hasCompanySavedPrompts = Boolean(
    activeCompany?.customPrompts &&
    activeCompany.customPrompts.length > 0 &&
    !isGenericFallbackPromptList(activeCompany.customPrompts)
  );

  const hasRealCustomizedPrompts = Boolean(
    prompts.length > 0 &&
    !isGenericFallbackPromptList(prompts) &&
    (
      hasGeneratedLivePrompts ||
      hasManuallyEditedPrompts ||
      hasCompanySavedPrompts ||
      (externalPrompts && externalPrompts.length > 0)
    )
  );

  const handleSelectPromptTargetCount = (count: 15 | 30) => {
    setPromptTargetCount(count);
    if (!hasManuallyEditedPrompts) {
      setHasGeneratedLivePrompts(false);
      setPrompts([]);
      autoFetchedKeyRef.current = '';
      if (isValidCompanyUrl(targetUrl)) {
        void fetchPromptsFromLiveSite(targetUrl, brandName, responseLanguage, count);
      }
    }
  };

  // Exact client credit calculations
  const userCreditView = getUserCredits(currentUser as any);
  const userRemainingCredits = currentUser
    ? (currentUser.role === 'admin' ? 999999 : userCreditView.remaining)
    : 0;

  // Automatically synchronize response language when UI language changes (without injecting placeholder questions)
  useEffect(() => {
    if (!activeCompany?.responseLanguage) {
      setResponseLanguage(uiLang);
      if (!hasManuallyEditedPrompts && !hasGeneratedLivePrompts) {
        setPrompts([]);
      }
    }
  }, [uiLang, activeCompany, hasManuallyEditedPrompts, hasGeneratedLivePrompts]);

  const [competitors, setCompetitors] = useState<string[]>([]);
  const [newCompetitorInput, setNewCompetitorInput] = useState('');
  const [suggestedCompetitors, setSuggestedCompetitors] = useState<string[]>([]);
  const [isFindingCompetitors, setIsFindingCompetitors] = useState(false);
  const [competitorNotification, setCompetitorNotification] = useState('');
  const [promptInputMode, setPromptInputMode] = useState<'prompts' | 'seo_keywords'>('prompts');
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);

  useEffect(() => {
    if (!isConfirmModalOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsConfirmModalOpen(false);
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isConfirmModalOpen]);
  const [pendingSkipStaging, setPendingSkipStaging] = useState<boolean>(true);
  const [seoKeywordsInput, setSeoKeywordsInput] = useState('');
  const [promptGeneratorEngine, setPromptGeneratorEngine] = useState<'gemini' | 'openai' | 'claude' | 'ollama'>('openai');
  const [promptGeneratorModel, setPromptGeneratorModel] = useState<string>('gpt-6-luna');
  const [lastGeneratedModelUsed, setLastGeneratedModelUsed] = useState<string>('');

  // Curated & lockable departments/offerings state
  const [departments, setDepartments] = useState<string[]>([]);
  const [hasUserModifiedDepartments, setHasUserModifiedDepartments] = useState<boolean>(false);
  const [isDepartmentsLocked, setIsDepartmentsLocked] = useState<boolean>(false);
  const [isPromptsLocked, setIsPromptsLocked] = useState<boolean>(false);
  const [newDepartmentInput, setNewDepartmentInput] = useState<string>('');
  const [isAddingDepartment, setIsAddingDepartment] = useState<boolean>(false);
  const [lockNotification, setLockNotification] = useState<string>('');

  const [configuredModels, setConfiguredModels] = useState<Partial<Record<SupportedEngine, string>>>({
    chatgpt: 'gpt-6-luna',
    gemini: 'gemini-3.1-flash-lite',
    perplexity: 'sonar',
    google_aio: 'dataforseo-google-aio',
    google_aimode: 'dataforseo-google-aimode',
    copilot: 'bing_copilot',
  });

  const [isStateLoaded, setIsStateLoaded] = useState(false);

  const getStorageKey = (company: CompanyProfile | null | undefined, rawUrl?: string) => {
    if (company?.id) return `geoo_form_state_comp_${company.id}`;
    const raw = rawUrl || company?.targetUrl || company?.domain || targetUrl || '';
    const clean = raw.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase().trim();
    return clean ? `geoo_form_state_dom_${clean}` : '';
  };

  // 1. Auto-restore form state whenever activeCompany changes
  useEffect(() => {
    setIsStateLoaded(false);
    const key = getStorageKey(activeCompany, activeCompany?.targetUrl || activeCompany?.domain);
    let loadedFromStorage = false;

    if (key && typeof window !== 'undefined') {
      const raw = localStorage.getItem(key);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed) {
            if (Array.isArray(parsed.selectedEngines) && parsed.selectedEngines.length > 0) {
              setSelectedEngines(sanitizeEngines(parsed.selectedEngines));
            }
            if (Array.isArray(parsed.departments)) {
              setDepartments(parsed.departments);
              setHasUserModifiedDepartments(true);
            }
            if (typeof parsed.isDepartmentsLocked === 'boolean') {
              setIsDepartmentsLocked(parsed.isDepartmentsLocked);
            }
            if (Array.isArray(parsed.competitors) && parsed.competitors.length > 0) {
              const hasPollutedNoise =
                parsed.competitors.length > 20 ||
                parsed.competitors.some(
                  (c: any) =>
                    typeof c === 'string' &&
                    /^(moje praktično priporočilo|priporočljivi ponudniki|model sodelovanja|mesečni pavšal|profil in vloga|integracijo s cms)$/i.test(c.trim())
                );
              if (hasPollutedNoise && activeCompany?.competitors && activeCompany.competitors.length > 0) {
                setCompetitors(activeCompany.competitors.slice(0, 20));
              } else {
                setCompetitors(parsed.competitors.slice(0, 20));
              }
            }
            if (Array.isArray(parsed.prompts) && parsed.prompts.length > 0 && !isGenericFallbackPromptList(parsed.prompts)) {
              setPrompts(parsed.prompts);
              if (parsed.prompts.length > 15) {
                setPromptTargetCount(30);
              }
              if (parsed.hasManuallyEditedPrompts) {
                setHasManuallyEditedPrompts(true);
              }
              if (parsed.hasGeneratedLivePrompts) {
                setHasGeneratedLivePrompts(true);
              }
            }
            if (typeof parsed.isPromptsLocked === 'boolean') {
              setIsPromptsLocked(parsed.isPromptsLocked);
            }
            if (parsed.currentArchetype) {
              setCurrentArchetype(parsed.currentArchetype);
            }
            if (parsed.responseLanguage) {
              setResponseLanguage(parsed.responseLanguage);
            }
            if (typeof parsed.isMock === 'boolean') {
              setIsMock(parsed.isMock);
            }
            loadedFromStorage = true;
          }
        } catch {}
      }
    }

    if (activeCompany) {
      setBrandName(activeCompany.name);
      setTargetUrl(activeCompany.targetUrl || (activeCompany.domain ? `https://${activeCompany.domain}` : ''));

      if (!loadedFromStorage) {
        if (activeCompany.selectedEngines && activeCompany.selectedEngines.length > 0) {
          setSelectedEngines(sanitizeEngines(activeCompany.selectedEngines));
        }
        if (activeCompany.lockedDepartments && activeCompany.lockedDepartments.length > 0) {
          setDepartments(activeCompany.lockedDepartments);
          setIsDepartmentsLocked(true);
          setHasUserModifiedDepartments(true);
        } else if (activeCompany.savedDepartments && activeCompany.savedDepartments.length > 0) {
          setDepartments(activeCompany.savedDepartments);
          setHasUserModifiedDepartments(true);
        }
        if (activeCompany.competitors && activeCompany.competitors.length > 0) {
          setCompetitors(activeCompany.competitors);
        }
        if (activeCompany.customPrompts && activeCompany.customPrompts.length > 0 && !isGenericFallbackPromptList(activeCompany.customPrompts)) {
          setPrompts(
            activeCompany.customPrompts.map((p, idx) => ({
              id: `p_cmp_${idx}_${Date.now()}`,
              promptText: p.promptText,
              intent: p.intent || 'commercial',
            }))
          );
          if (activeCompany.customPrompts.length > 15) {
            setPromptTargetCount(30);
          }
          setHasManuallyEditedPrompts(true);
          setIsPromptsLocked(activeCompany.isPromptsLocked ?? true);
        } else {
          setPrompts([]);
          setIsPromptsLocked(false);
          setHasManuallyEditedPrompts(false);
          setHasGeneratedLivePrompts(false);
        }
        if (activeCompany.responseLanguage) {
          setResponseLanguage(activeCompany.responseLanguage);
        }
        if (activeCompany.auditArchetype) {
          setCurrentArchetype(activeCompany.auditArchetype);
        }
        if (typeof activeCompany.isMock === 'boolean') {
          setIsMock(activeCompany.isMock);
        }
      }
    }

    setIsStateLoaded(true);
  }, [activeCompany?.id]);

  // 2. Auto-save form state per company / domain whenever any form parameter changes
  useEffect(() => {
    if (!isStateLoaded) return;
    const key = getStorageKey(activeCompany, targetUrl);
    if (!key || typeof window === 'undefined') return;

    const payload = {
      selectedEngines,
      departments,
      isDepartmentsLocked,
      competitors,
      prompts,
      isPromptsLocked,
      currentArchetype,
      responseLanguage,
      isMock,
      hasManuallyEditedPrompts,
      hasGeneratedLivePrompts,
    };

    try {
      localStorage.setItem(key, JSON.stringify(payload));
    } catch {}

    if (activeCompany && onUpdateCompany) {
      const timeoutId = setTimeout(() => {
        onUpdateCompany({
          ...activeCompany,
          selectedEngines,
          savedDepartments: departments,
          lockedDepartments: isDepartmentsLocked ? departments : activeCompany.lockedDepartments,
          isDepartmentsLocked,
          competitors,
          customPrompts: (!isGenericFallbackPromptList(prompts) && (isPromptsLocked || hasGeneratedLivePrompts || hasManuallyEditedPrompts))
            ? prompts.map((p) => ({ promptText: p.promptText, intent: p.intent }))
            : activeCompany.customPrompts,
          isPromptsLocked,
          auditArchetype: currentArchetype,
          responseLanguage,
          isMock,
        }).catch(() => {});
      }, 500);
      return () => clearTimeout(timeoutId);
    }
  }, [
    isStateLoaded,
    selectedEngines,
    departments,
    isDepartmentsLocked,
    competitors,
    prompts,
    isPromptsLocked,
    currentArchetype,
    responseLanguage,
    isMock,
    hasManuallyEditedPrompts,
    hasGeneratedLivePrompts,
    activeCompany?.id,
    targetUrl,
  ]);

  useEffect(() => {
    if (externalArchetype) {
      setCurrentArchetype(externalArchetype);
      if (!hasManuallyEditedPrompts) {
        setHasGeneratedLivePrompts(false);
        setPrompts([]);
      }
    }
  }, [externalArchetype, promptTargetCount]);

  useEffect(() => {
    if (externalPrompts && externalPrompts.length > 0) {
      setPrompts(
        externalPrompts.map((p, idx) => ({
          id: `p_ext_${idx}_${Date.now()}`,
          promptText: p.promptText,
          intent: p.intent || 'commercial',
        }))
      );
      if (externalPrompts.length > 15) {
        setPromptTargetCount(30);
      }
      setHasManuallyEditedPrompts(true);
    }
  }, [externalPrompts]);

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) {
          if (d.settings.promptGeneratorEngine) {
            setPromptGeneratorEngine(d.settings.promptGeneratorEngine);
          }
          if (d.settings.promptGeneratorModel) {
            setPromptGeneratorModel(d.settings.promptGeneratorModel);
          }
          // When DataForSEO is enabled globally, reflect flat DataForSEO per-call cost (~$0.004) in pre-scan estimator
          const dfsActive = Boolean(d.settings.useDataForSeoActive);
          setConfiguredModels({
            chatgpt: dfsActive ? 'dataforseo-chatgpt' : (d.settings.openaiModel || 'gpt-6-luna'),
            claude: d.settings.anthropicModel || 'claude-sonnet-5',
            gemini: dfsActive ? 'dataforseo-gemini' : (d.settings.geminiModel || 'gemini-3.1-flash-lite'),
            perplexity: d.settings.perplexityModel || 'sonar',
            google_aio: dfsActive ? 'dataforseo-google-aio' : 'google_search_aio',
            google_aimode: 'dataforseo-google-aimode',
            copilot: 'bing_copilot',
            ollama: d.settings.ollamaModel || 'glm-5.3-flash:cloud',
          });
        }
      })
      .catch(() => {});
  }, []);

  const isTechnicalMode = isMock || selectedEngines.length === 0;

  const effectiveEstimateQueries = prompts.length > 0 ? prompts.length : promptTargetCount;
  const checkupEstimate = estimateCheckupCost({
    engines: sanitizeEngines(selectedEngines.length > 0 ? selectedEngines : ['chatgpt']),
    queriesCount: effectiveEstimateQueries,
    isMock: isTechnicalMode,
    configuredModels,
  });
  // Estimated credit price of this run (upper estimate + ~10% for the AI judge), shown before the user confirms.
  const costCredits = isTechnicalMode ? 0 : chargeCredits(checkupEstimate.estMaxUsd * 1.1);
  const creditsAfter = Math.max(0, userRemainingCredits - costCredits);
  const costCreditsLabel = isTechnicalMode ? '0 kreditov (Brezplačno)' : `~${formatCredits(costCredits)} kreditov`;
  const isAdminUser = currentUser?.role === 'admin';
  const remainingLabel = isAdminUser ? '∞' : formatCredits(userRemainingCredits);
  const afterLabel = isAdminUser ? '∞' : formatCredits(creditsAfter);
  const [crawlSummary, setCrawlSummary] = useState<{
    pageTitle?: string;
    servicesFound?: string[];
    wordCount?: number;
  } | null>(null);

  const effectiveDepartments: string[] = hasUserModifiedDepartments
    ? departments
    : (departments.length > 0 ? departments : (crawlSummary?.servicesFound || []));

  const inferBrandFromUrl = (url: string): string => {
    return inferCompanyName(url);
  };

  const updateSuggestedCompetitors = (url: string, brand?: string) => {
    if (!url || !url.trim()) {
      setSuggestedCompetitors([]);
      return;
    }
    const comps = getTopCompetitorSuggestions(url, undefined, brand || brandName);
    const activeBrand = (brand || brandName || '').toLowerCase().trim();
    const cleanDomain = url.replace(/^https?:\/\//i, '').split('/')[0].toLowerCase().trim();

    const filtered = comps.filter((c) => {
      const cl = c.toLowerCase().trim();
      return cl !== activeBrand && !cleanDomain.includes(cl) && !cl.includes(cleanDomain);
    });

    setSuggestedCompetitors(filtered);
  };

  const handleFindCompetitorsWithAI = async () => {
    const finalUrl = targetUrl.trim() || activeCompany?.targetUrl || activeCompany?.domain || '';
    if (!finalUrl) {
      setCompetitorNotification('Najprej vnesite spletno stran podjetja!');
      setTimeout(() => setCompetitorNotification(''), 3000);
      return;
    }

    const finalBrand = brandName.trim() || inferBrandFromUrl(finalUrl) || activeCompany?.name || 'Podjetje';
    setIsFindingCompetitors(true);
    setCompetitorNotification('AI išče tekmece v slovenski panogi...');

    try {
      const res = await fetch('/api/competitors/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: finalUrl,
          brandName: finalBrand,
          industry: crawlSummary?.pageTitle || undefined,
          location: 'Slovenija',
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.competitors) && data.competitors.length > 0) {
          const brandLower = finalBrand.toLowerCase().trim();
          const cleanDomain = finalUrl.replace(/^https?:\/\//i, '').split('/')[0].toLowerCase().trim();

          const filtered: string[] = data.competitors.filter((c: string) => {
            const cl = c.toLowerCase().trim();
            return cl !== brandLower && !cleanDomain.includes(cl) && !cl.includes(cleanDomain);
          });

          setSuggestedCompetitors(filtered);
          const currentLower = competitors.map((c) => (typeof c === 'string' ? c.toLowerCase().trim() : ''));
          const newOnes = filtered.filter((c) => !currentLower.includes(c.toLowerCase().trim()));
          if (newOnes.length > 0) {
            setCompetitorNotification(`AI je našel ${filtered.length} tekmecev za panogo!`);
          } else {
            setCompetitorNotification('Vsi najdeni tekmeci so že na vašem seznamu.');
          }
          setTimeout(() => setCompetitorNotification(''), 4000);
          return;
        }
      }
      setCompetitorNotification('AI ni našel dodatnih tekmecev.');
      setTimeout(() => setCompetitorNotification(''), 3000);
    } catch (err) {
      console.error('Failed to find competitors with AI:', err);
      setCompetitorNotification('Napaka pri AI iskanju tekmecev.');
      setTimeout(() => setCompetitorNotification(''), 3000);
    } finally {
      setIsFindingCompetitors(false);
    }
  };

  const handleAddCompetitor = (name: any) => {
    const raw = typeof name === 'string' ? name : (name?.name ? String(name.name) : '');
    const clean = raw.trim();
    if (!clean) return;
    if (!competitors.some((c) => (typeof c === 'string' ? c.toLowerCase() : '') === clean.toLowerCase())) {
      setCompetitors((prev) => [...prev, clean]);
    }
    setNewCompetitorInput('');
  };

  const handleAddAllSuggestedCompetitors = () => {
    const currentLower = competitors.map((c) => (typeof c === 'string' ? c.toLowerCase().trim() : ''));
    const toAdd = suggestedCompetitors
      .map((c: any) => (typeof c === 'string' ? c : c?.name))
      .filter((n: any): n is string => typeof n === 'string' && n.trim().length > 0 && !currentLower.includes(n.toLowerCase().trim()))
      .slice(0, 5);
    setCompetitors((prev) => [...prev, ...toAdd]);
  };

  const handleRemoveCompetitor = (name: string) => {
    setCompetitors((prev) => prev.filter((c) => c !== name));
  };

  const fetchPromptsFromLiveSite = async (
    urlToFetch?: string,
    brandToFetch?: string,
    langToFetch?: 'sl' | 'en',
    countToFetch?: number,
    archetypeOverride?: 'raw_discovery' | 'trust_reputation' | 'custom'
  ) => {
    const finalUrl = urlToFetch || targetUrl;
    const finalBrand = brandToFetch || brandName || inferBrandFromUrl(finalUrl) || 'Znamka';
    const effectiveLang = langToFetch || responseLanguage || 'sl';
    const effectiveCount = countToFetch || promptTargetCount;
    const targetArchetype = archetypeOverride || currentArchetype;
    if (!isValidCompanyUrl(finalUrl)) return;

    let cleanUrl = finalUrl.trim();
    if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
      cleanUrl = `https://${cleanUrl}`;
    }

    autoFetchedKeyRef.current = `${cleanUrl}|${effectiveLang}|${targetArchetype}|${effectiveCount}`;
    setPromptGenError(null);
    setIsFetchingPrompts(true);
    try {
      const res = await fetch('/api/prompts/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUrl: cleanUrl,
          brandName: finalBrand,
          locale: effectiveLang,
          responseLanguage: effectiveLang,
          archetypeType: targetArchetype === 'trust_reputation' ? 'trust_reputation' : 'raw_discovery',
          generatorEngine: promptGeneratorEngine,
          generatorModel: promptGeneratorModel,
          promptCount: effectiveCount,
          customCategories: departments.length > 0 ? departments : undefined,
        }),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        setPromptGenError(errBody?.message || errBody?.error || 'AI ni uspel sestaviti vprašanj iz spletne strani.');
        return;
      }

      const data = await res.json();
      if (data.method === 'semantic' || isGenericFallbackPromptList(data.prompts)) {
        setPromptGenError('AI modelu ni uspelo sestaviti specifičnih vprašanj za to spletno stran. Poskusite znova.');
        return;
      }

      if (res.ok) {
        if (data.modelUsed) {
          setLastGeneratedModelUsed(data.modelUsed);
        }
        if (data.prompts && data.prompts.length > 0) {
          const generatedPrompts: CustomPromptItem[] = data.prompts.map((p: any, idx: number) => ({
            id: `p_live_${idx}_${Date.now()}`,
            promptText: p.promptText,
            intent: p.intent || 'commercial',
          }));
          setPrompts(generatedPrompts);
          if (data.prompts.length > 15) {
            setPromptTargetCount(30);
          }
          setHasManuallyEditedPrompts(false);
          setHasGeneratedLivePrompts(true);
          setIsPromptsLocked(true);
          setIsPromptStudioOpen(true);
          if (data.crawlSummary) {
            setCrawlSummary(data.crawlSummary);
            if (Array.isArray(data.crawlSummary.servicesFound) && data.crawlSummary.servicesFound.length > 0) {
              if (!isDepartmentsLocked && !hasUserModifiedDepartments) {
                setDepartments(data.crawlSummary.servicesFound);
              }
            }
          }
          if (Array.isArray(data.suggestedCompetitors) && data.suggestedCompetitors.length > 0) {
            const clean = data.suggestedCompetitors
              .map((c: any) => (typeof c === 'string' ? c : c?.name))
              .filter((n: any): n is string => typeof n === 'string' && n.trim().length > 0);
            if (clean.length > 0) setSuggestedCompetitors(clean);
          }

          // Persist directly to activeCompany in Postgres and parent state
          if (activeCompany) {
            const updatedComp: CompanyProfile = {
              ...activeCompany,
              customPrompts: generatedPrompts.map((p) => ({ promptText: p.promptText, intent: p.intent })),
              isPromptsLocked: true,
              savedDepartments: (data.crawlSummary?.servicesFound && data.crawlSummary.servicesFound.length > 0)
                ? data.crawlSummary.servicesFound
                : activeCompany.savedDepartments,
              responseLanguage: effectiveLang,
            };
            fetch('/api/companies', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(updatedComp),
            }).then(() => {
              if (onUpdateCompany) {
                onUpdateCompany(updatedComp);
              }
            }).catch((err) => {
              console.error('Failed to auto-save generated prompts to company:', err);
            });
          }

          // Persist to localStorage
          const cleanDomain = cleanUrl.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase();
          if (cleanDomain && typeof window !== 'undefined') {
            try {
              localStorage.setItem(`geoo_locked_prompts_${cleanDomain}`, JSON.stringify(generatedPrompts));
            } catch {}
          }
          const storageKey = getStorageKey(activeCompany, cleanUrl);
          if (storageKey && typeof window !== 'undefined') {
            try {
              localStorage.setItem(
                storageKey,
                JSON.stringify({
                  selectedEngines,
                  departments: data.crawlSummary?.servicesFound || departments,
                  isDepartmentsLocked,
                  competitors,
                  prompts: generatedPrompts,
                  isPromptsLocked: true,
                  currentArchetype,
                  responseLanguage: effectiveLang,
                  isMock,
                  hasManuallyEditedPrompts: false,
                  hasGeneratedLivePrompts: true,
                })
              );
            } catch {}
          }
        }
      }
    } catch (err) {
      console.error('Failed to preview prompts from site:', err);
      setPromptGenError('Napaka pri povezavi z AI generatorjem vprašanj. Poskusite znova.');
    } finally {
      setIsFetchingPrompts(false);
    }
  };

  // Automatically crawl & generate AI questions whenever a valid company link is added/entered before scanning
  useEffect(() => {
    if (!isStateLoaded || isTechnicalMode || isFetchingPrompts || hasRealCustomizedPrompts) return;
    if (!isValidCompanyUrl(targetUrl)) return;

    let cleanUrl = targetUrl.trim();
    if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
      cleanUrl = `https://${cleanUrl}`;
    }
    const key = `${cleanUrl}|${responseLanguage}|${currentArchetype}|${promptTargetCount}`;
    if (autoFetchedKeyRef.current === key) return;

    const timer = setTimeout(() => {
      void fetchPromptsFromLiveSite(cleanUrl, brandName || inferBrandFromUrl(cleanUrl), responseLanguage, promptTargetCount);
    }, 650);

    return () => clearTimeout(timer);
  }, [
    isStateLoaded,
    isTechnicalMode,
    isFetchingPrompts,
    hasRealCustomizedPrompts,
    targetUrl,
    brandName,
    responseLanguage,
    currentArchetype,
    promptTargetCount,
  ]);

  const persistDepartments = async (deps: string[], locked: boolean) => {
    const rawUrl = targetUrl || activeCompany?.targetUrl || activeCompany?.domain || '';
    const cleanDomain = rawUrl.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase();
    if (cleanDomain && typeof window !== 'undefined') {
      if (locked) {
        localStorage.setItem(`geoo_locked_deps_${cleanDomain}`, JSON.stringify(deps));
      } else {
        localStorage.removeItem(`geoo_locked_deps_${cleanDomain}`);
      }
    }

    if (activeCompany) {
      const updatedComp: CompanyProfile = {
        ...activeCompany,
        lockedDepartments: deps,
        isDepartmentsLocked: locked,
      };
      try {
        await fetch('/api/companies', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedComp),
        });
        if (onUpdateCompany) {
          await onUpdateCompany(updatedComp);
        }
      } catch (err) {
        console.error('Failed to save company locked departments:', err);
      }
    }
  };

  const handleRemoveDepartment = (depToRemove: string) => {
    const currentList = hasUserModifiedDepartments ? departments : (departments.length > 0 ? departments : (crawlSummary?.servicesFound || []));
    setHasUserModifiedDepartments(true);
    const updated = currentList.filter((d) => d !== depToRemove);
    setDepartments(updated);
    if (isDepartmentsLocked) {
      persistDepartments(updated, true);
    }
  };

  const handleClearAllDepartments = () => {
    setHasUserModifiedDepartments(true);
    setDepartments([]);
    if (isDepartmentsLocked) {
      persistDepartments([], true);
    }
  };

  const handleAddDepartment = () => {
    const clean = newDepartmentInput.trim();
    if (!clean) return;
    const currentList = hasUserModifiedDepartments ? departments : (departments.length > 0 ? departments : (crawlSummary?.servicesFound || []));
    setHasUserModifiedDepartments(true);
    if (!currentList.some((d) => d.toLowerCase() === clean.toLowerCase())) {
      const updated = [...currentList, clean];
      setDepartments(updated);
      if (isDepartmentsLocked) {
        persistDepartments(updated, true);
      }
    }
    setNewDepartmentInput('');
    setIsAddingDepartment(false);
  };

  const handleToggleLockDepartments = async () => {
    const nextLocked = !isDepartmentsLocked;
    setIsDepartmentsLocked(nextLocked);
    await persistDepartments(departments, nextLocked);
    setLockNotification(
      nextLocked
        ? `Oddelki in ponudba so zaklenjeni za ${brandName || 'naročnika'}! 🔒`
        : 'Oddelki odklenjeni za osvežitev z AI.'
    );
    setTimeout(() => setLockNotification(''), 3500);
  };

  const persistPrompts = async (currPrompts: CustomPromptItem[], locked: boolean) => {
    const rawUrl = targetUrl || activeCompany?.targetUrl || activeCompany?.domain || '';
    const cleanDomain = rawUrl.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase();
    if (cleanDomain && typeof window !== 'undefined') {
      if (locked) {
        localStorage.setItem(`geoo_locked_prompts_${cleanDomain}`, JSON.stringify(currPrompts));
      } else {
        localStorage.removeItem(`geoo_locked_prompts_${cleanDomain}`);
      }
    }

    if (activeCompany) {
      const updatedComp: CompanyProfile = {
        ...activeCompany,
        customPrompts: currPrompts.map((p) => ({ promptText: p.promptText, intent: p.intent })),
        isPromptsLocked: locked,
      };
      try {
        await fetch('/api/companies', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedComp),
        });
        if (onUpdateCompany) {
          await onUpdateCompany(updatedComp);
        }
      } catch (err) {
        console.error('Failed to save company custom prompts:', err);
      }
    }
  };

  const handleToggleLockPrompts = async () => {
    const nextLocked = !isPromptsLocked;
    setIsPromptsLocked(nextLocked);
    await persistPrompts(prompts, nextLocked);
    setLockNotification(
      nextLocked
        ? `Vprašanja so zaklenjena kot stalni nabor za ${brandName || 'naročnika'}! 🔒`
        : 'Vprašanja odklenjena za poljubno urejanje.'
    );
    setTimeout(() => setLockNotification(''), 3500);
  };

  const handleRegenerateFromDepartments = async () => {
    if (departments.length === 0) return;
    const finalUrl = targetUrl.trim() || activeCompany?.targetUrl || 'https://primer.si';
    const finalBrand = brandName.trim() || activeCompany?.name || 'Znamka';
    const effectiveLang = responseLanguage || 'sl';

    setIsFetchingPrompts(true);
    try {
      let cleanUrl = finalUrl.trim();
      if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
        cleanUrl = `https://${cleanUrl}`;
      }

      const res = await fetch('/api/prompts/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUrl: cleanUrl,
          brandName: finalBrand,
          locale: effectiveLang,
          responseLanguage: effectiveLang,
          archetypeType: currentArchetype === 'trust_reputation' ? 'trust_reputation' : 'raw_discovery',
          generatorEngine: promptGeneratorEngine,
          generatorModel: promptGeneratorModel,
          promptCount: promptTargetCount,
          customCategories: departments,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.modelUsed) {
          setLastGeneratedModelUsed(data.modelUsed);
        }
        if (data.prompts && data.prompts.length > 0) {
          const generated = data.prompts.map((p: any, idx: number) => ({
            id: `p_dept_${idx}_${Date.now()}`,
            promptText: p.promptText,
            intent: p.intent || 'commercial',
          }));
          setPrompts(generated);
          if (data.prompts.length > 15) {
            setPromptTargetCount(30);
          }
          setHasManuallyEditedPrompts(true);
          setHasGeneratedLivePrompts(true);
          if (isPromptsLocked) {
            await persistPrompts(generated, true);
          }
          setLockNotification('Vprašanja uspešno sestavljena iz vaših oddelkov! ✨');
          setTimeout(() => setLockNotification(''), 4000);
        }
      }
    } catch (err) {
      console.error('Failed to regenerate prompts from departments:', err);
    } finally {
      setIsFetchingPrompts(false);
    }
  };

  const handleConvertSeoKeywords = async () => {
    const rawLines = seoKeywordsInput
      .split(/[\n,]+/)
      .map((k) => k.trim())
      .filter((k) => k.length > 1)
      .slice(0, 20);

    if (rawLines.length === 0) return;

    setIsFetchingPrompts(true);
    try {
      const res = await fetch('/api/prompts/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUrl: targetUrl.trim() || 'https://example.com',
          brandName: brandName.trim() || 'Znamka',
          locale: responseLanguage,
          responseLanguage,
          seoKeywords: rawLines,
          archetypeType: currentArchetype === 'trust_reputation' ? 'trust_reputation' : 'raw_discovery',
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.prompts && data.prompts.length > 0) {
          setPrompts(
            data.prompts.map((p: any, idx: number) => ({
              id: `p_seo_${idx}_${Date.now()}`,
              promptText: p.promptText,
              intent: p.intent || 'commercial',
            }))
          );
          setHasManuallyEditedPrompts(true);
          setPromptInputMode('prompts');
          if (Array.isArray(data.suggestedCompetitors) && data.suggestedCompetitors.length > 0) {
            const clean = data.suggestedCompetitors
              .map((c: any) => (typeof c === 'string' ? c : c?.name))
              .filter((n: any): n is string => typeof n === 'string' && n.trim().length > 0);
            if (clean.length > 0) setSuggestedCompetitors(clean);
          }
        }
      }
    } finally {
      setIsFetchingPrompts(false);
    }
  };

  const handleUrlChange = (val: string) => {
    setTargetUrl(val);
    setPromptGenError(null);
    updateSuggestedCompetitors(val);
    if (!hasManuallyEditedPrompts) {
      setHasGeneratedLivePrompts(false);
      setPrompts([]);
      autoFetchedKeyRef.current = '';
    }
    if (!brandName || brandName === inferBrandFromUrl(targetUrl)) {
      const inferred = inferBrandFromUrl(val);
      if (inferred) {
        setBrandName(inferred);
      }
    }
  };

  const handleBrandChange = (val: string) => {
    setBrandName(val);
    if (!hasManuallyEditedPrompts) {
      setHasGeneratedLivePrompts(false);
    }
  };

  const handleSelectPreset = (p: { name: string; url: string; brand: string }) => {
    setTargetUrl(p.url);
    setBrandName(p.brand);
    updateSuggestedCompetitors(p.url);
    fetchPromptsFromLiveSite(p.url, p.brand, responseLanguage);
  };

  const toggleEngine = (id: SupportedEngine) => {
    if (id === 'claude' || id === 'ollama') {
      return;
    }
    if (selectedEngines.includes(id)) {
      const next = selectedEngines.filter((e) => e !== id);
      setSelectedEngines(next);
      if (next.length === 0) {
        setIsMock(true);
      }
    } else {
      setSelectedEngines([...selectedEngines, id]);
      if (isMock) {
        setIsMock(false);
      }
    }
  };

  const handleUpdatePromptText = (id: string, text: string) => {
    setHasManuallyEditedPrompts(true);
    setPrompts((prev) => prev.map((p) => (p.id === id ? { ...p, promptText: text } : p)));
  };

  const handleDeletePrompt = (id: string) => {
    setHasManuallyEditedPrompts(true);
    setPrompts((prev) => prev.filter((p) => p.id !== id));
  };

  const handleAddPrompt = () => {
    if (!newPromptText.trim()) return;
    setHasManuallyEditedPrompts(true);
    setPrompts((prev) => [
      ...prev,
      {
        id: `p_${Date.now()}`,
        promptText: newPromptText.trim(),
        intent: 'custom',
      },
    ]);
    setNewPromptText('');
  };

  const hasPreparedPrompts = prompts.length > 0;

  const handleResetPrompts = () => {
    setPrompts([]);
    setHasManuallyEditedPrompts(false);
    setHasGeneratedLivePrompts(false);
    setPromptGenError(null);
    autoFetchedKeyRef.current = '';
    setCrawlSummary(null);
    setSystemPrompt('');
    if (isValidCompanyUrl(targetUrl)) {
      void fetchPromptsFromLiveSite(targetUrl, brandName, responseLanguage, promptTargetCount);
    }
  };

  const handleOpenConfirm = (skipStagingChoice?: boolean) => {
    if (!targetUrl.trim() || isLoading) return;
    const shouldSkipStaging = skipStagingChoice !== undefined ? skipStagingChoice : true;
    setPendingSkipStaging(shouldSkipStaging);
    setIsConfirmModalOpen(true);
  };

  const handleConfirmAndStart = () => {
    setIsConfirmModalOpen(false);
    executeStartAudit(pendingSkipStaging);
  };

  const executeStartAudit = (shouldSkipStaging: boolean) => {
    if (!targetUrl.trim() || isLoading) return;

    // Safety guard: For real audits, AI questions must be generated first
    if (!hasRealCustomizedPrompts && !isTechnicalMode) {
      fetchPromptsFromLiveSite();
      return;
    }

    let cleanUrl = targetUrl.trim();
    if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
      cleanUrl = `https://${cleanUrl}`;
    }

    const finalBrand = brandName.trim() || inferBrandFromUrl(cleanUrl) || 'Znamka';
    const rawKeywords = seoKeywordsInput.split(/[\n,]+/).map((k) => k.trim()).filter(Boolean).slice(0, 20);

    const isCustomized = hasRealCustomizedPrompts;

    onStartAudit({
      targetUrl: cleanUrl,
      brandName: finalBrand,
      engines: sanitizeEngines(selectedEngines.length > 0 ? selectedEngines : ['chatgpt', 'gemini']),
      locale: responseLanguage,
      responseLanguage,
      marketCountry: 'Slovenija',
      competitors,
      seoKeywords: rawKeywords,
      isMock: isTechnicalMode,
      customPrompts: prompts.map((p) => ({ promptText: p.promptText, intent: p.intent })),
      systemPrompt: systemPrompt.trim() ? systemPrompt.trim() : undefined,
      companyId: activeCompany?.id,
      auditArchetype: currentArchetype,
      skipStaging: shouldSkipStaging,
      hasReviewedPrompts: isCustomized,
      hasCustomPrompts: isCustomized,
      crawlSummary: crawlSummary || undefined,
      modelUsed: lastGeneratedModelUsed || undefined,
      configuredModels,
    });
  };

  const getIntentBadge = (intent: string) => {
    const isEn = uiLang === 'en';
    switch (intent) {
      case 'commercial':
        return { label: isEn ? 'Commercial' : 'Komercialno', color: 'bg-blue-500/10 text-blue-700  border-blue-200 ' };
      case 'comparative':
        return { label: isEn ? 'Comparison' : 'Primerjava', color: 'bg-amber-500/10 text-amber-700  border-amber-200 ' };
      case 'problem_solution':
        return { label: isEn ? 'Problem & Solution' : 'Rešitev Težave', color: 'bg-emerald-500/10 text-emerald-700  border-emerald-200 ' };
      case 'pricing_model':
        return { label: isEn ? 'Pricing Model' : 'Cenovni Model', color: 'bg-purple-500/10 text-purple-700  border-purple-200 ' };
      case 'technical':
        return { label: isEn ? 'Technical' : 'Tehnično', color: 'bg-cyan-500/10 text-cyan-700  border-cyan-200 ' };
      case 'discovery':
        return { label: isEn ? 'Discovery' : 'Odkrivanje', color: 'bg-sky-500/10 text-sky-700  border-sky-200 ' };
      case 'reputational':
        return { label: isEn ? 'Trust & Reviews' : 'Mnenja & Ugled', color: 'bg-rose-500/10 text-rose-700  border-rose-200 ' };
      case 'brand_search':
        return { label: isEn ? 'About Brand' : 'O Znamki', color: 'bg-slate-500/10 text-slate-700  border-slate-200 ' };
      default:
        return { label: isEn ? 'Custom' : 'Po meri', color: 'bg-zinc-100  text-zinc-800  border-zinc-200/80 ' };
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto py-2">
      <div className="pro-card p-5 sm:p-6 space-y-4">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500  hover:text-zinc-900  transition-colors"
          >
            ← {t('common.backToCompany', { name: activeCompany?.name || '' })}
          </button>
        )}
        <form
          onSubmit={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return;
              const input = e.target as HTMLInputElement;
              if (
                input.placeholder?.includes('Dodaj tekmeca') ||
                input.placeholder?.includes('Vnesite novo vprašanje') ||
                input.placeholder?.includes('Ime oddelka')
              ) {
                return;
              }
              e.preventDefault();
            }
          }}
          className="space-y-4"
        >
          {/* Step 1: Target Brand/URL & AI Response Language */}
          <div className="space-y-3" data-tour="audit-input">
            {activeCompany && !isEditingCompanyTarget ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-zinc-200/80 bg-zinc-50/50">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                    <h2 className="text-sm font-bold text-zinc-900 truncate">
                      {brandName || activeCompany.name}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setIsEditingCompanyTarget(true)}
                      className="text-[11px] font-medium text-zinc-500 hover:text-zinc-900 underline underline-offset-2 cursor-pointer shrink-0"
                    >
                      Uredi URL
                    </button>
                  </div>
                  <p className="text-xs font-mono text-zinc-500 truncate mt-0.5 pl-4">
                    {targetUrl || activeCompany.targetUrl || activeCompany.domain}
                  </p>
                </div>

                <div className="sm:w-64 shrink-0">
                  <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                    {t('form.responseLanguage')}
                  </label>
                  <div className="inline-flex w-full p-0.5 rounded-lg bg-zinc-100 border border-zinc-200 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setResponseLanguage('sl');
                        if (!hasManuallyEditedPrompts) {
                          fetchPromptsFromLiveSite(targetUrl, brandName, 'sl');
                        }
                      }}
                      className={`flex-1 py-1.5 px-2 whitespace-nowrap rounded-md font-semibold transition-all cursor-pointer text-center ${
                        responseLanguage === 'sl'
                          ? 'bg-white text-zinc-950 shadow-2xs'
                          : 'text-zinc-500 hover:text-zinc-800'
                      }`}
                    >
                      {t('form.slovenian')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResponseLanguage('en');
                        if (!hasManuallyEditedPrompts) {
                          fetchPromptsFromLiveSite(targetUrl, brandName, 'en');
                        }
                      }}
                      className={`flex-1 py-1.5 px-2 whitespace-nowrap rounded-md font-semibold transition-all cursor-pointer text-center ${
                        responseLanguage === 'en'
                          ? 'bg-white text-zinc-950 shadow-2xs'
                          : 'text-zinc-500 hover:text-zinc-800'
                      }`}
                    >
                      {t('form.english')}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5 relative">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-zinc-700 flex items-center space-x-1.5">
                      <Globe className="w-3.5 h-3.5 text-zinc-400" />
                      <span>{t('form.urlLabel')}</span>
                    </label>
                    {activeCompany && (
                      <button
                        type="button"
                        onClick={() => setIsEditingCompanyTarget(false)}
                        className="text-[11px] text-zinc-500 hover:text-zinc-800 cursor-pointer"
                      >
                        Končaj
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    maxLength={250}
                    placeholder={t('form.urlPlaceholder')}
                    value={targetUrl}
                    onChange={(e) => handleUrlChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 bg-zinc-50/50 text-zinc-950 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-400/30 focus:border-zinc-400 font-mono transition-all"
                    required
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    {t('form.brandLabel')}
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    placeholder={t('form.brandPlaceholder')}
                    value={brandName}
                    onChange={(e) => handleBrandChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-zinc-200 bg-zinc-50/50 text-zinc-950 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-400/30 focus:border-zinc-400 transition-all"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                    {t('form.responseLanguage')}
                  </label>
                  <div className="inline-flex w-full p-0.5 rounded-lg bg-zinc-100 border border-zinc-200 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setResponseLanguage('sl');
                        if (!hasManuallyEditedPrompts) {
                          fetchPromptsFromLiveSite(targetUrl, brandName, 'sl');
                        }
                      }}
                      className={`flex-1 py-1.5 px-2 whitespace-nowrap rounded-md font-semibold transition-all cursor-pointer text-center ${
                        responseLanguage === 'sl'
                          ? 'bg-white text-zinc-950 shadow-2xs'
                          : 'text-zinc-500 hover:text-zinc-800'
                      }`}
                    >
                      {t('form.slovenian')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResponseLanguage('en');
                        if (!hasManuallyEditedPrompts) {
                          fetchPromptsFromLiveSite(targetUrl, brandName, 'en');
                        }
                      }}
                      className={`flex-1 py-1.5 px-2 whitespace-nowrap rounded-md font-semibold transition-all cursor-pointer text-center ${
                        responseLanguage === 'en'
                          ? 'bg-white text-zinc-950 shadow-2xs'
                          : 'text-zinc-500 hover:text-zinc-800'
                      }`}
                    >
                      {t('form.english')}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Step 2: Competitors Section: Chips + Auto-Suggestions */}
          <div className="p-3.5 rounded-xl border border-zinc-200/80 bg-zinc-50/40 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
              <div>
                <span className="text-xs font-semibold text-zinc-800">
                  Glavni tekmeci za primerjavo
                </span>
                <p className="text-[11px] text-zinc-500">
                  {uiLang === 'en'
                    ? 'AI search engines compare your brand against these competitors in consumer queries.'
                    : 'AI iskalniki ob poizvedbah kupcev primerjajo vašo znamko s temi podjetji.'}
                </p>
              </div>
            </div>

            {/* Current Competitor Chips + Add Input */}
            <div className="flex flex-wrap items-center gap-1.5">
              {competitors.map((comp) => (
                <span
                  key={comp}
                  className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-white  text-zinc-800  border border-zinc-200  shadow-2xs"
                >
                  <span>{comp}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveCompetitor(comp)}
                    className="p-0.5 text-zinc-400 hover:text-rose-500 rounded cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}

              <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                <input
                  type="text"
                  maxLength={80}
                  placeholder="Dodaj tekmeca..."
                  value={newCompetitorInput}
                  onChange={(e) => setNewCompetitorInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                      e.preventDefault();
                      handleAddCompetitor(newCompetitorInput);
                    }
                  }}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 bg-white text-zinc-900 placeholder:text-zinc-400 w-44 sm:w-48 focus:outline-none focus:border-zinc-400"
                />
                <button
                  type="button"
                  onClick={() => handleAddCompetitor(newCompetitorInput)}
                  disabled={!newCompetitorInput.trim()}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-zinc-200 hover:bg-zinc-300 text-zinc-800 disabled:opacity-40 cursor-pointer transition-colors"
                >
                  + Dodaj
                </button>
              </div>
            </div>
          </div>

          {/* Step 3: Analysis Scope & Engines */}
          <div className="p-3.5 rounded-xl border border-zinc-200/80 bg-zinc-50/40 space-y-3 text-xs" data-tour="model-engines">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-zinc-800">Način analize in AI iskalniki</span>
              {!isTechnicalMode && (
                <span className="text-[11px] text-zinc-500">
                  {sanitizeEngines(selectedEngines).length} izbranih iskalnikov
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Option A: Full GEO scan */}
              <button
                type="button"
                onClick={() => {
                  setIsMock(false);
                  if (selectedEngines.length === 0) setSelectedEngines(['gemini', 'chatgpt']);
                }}
                className={`flex-1 min-w-[200px] p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  !isTechnicalMode
                    ? 'bg-white border-blue-500/50 shadow-xs ring-1 ring-blue-500/20'
                    : 'bg-zinc-100/60 border-zinc-200 text-zinc-500 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-zinc-900 flex items-center gap-1.5">
                    <Rocket className={`w-3.5 h-3.5 ${!isTechnicalMode ? 'text-blue-600' : 'text-zinc-400'}`} />
                    <span>Polna GEO analiza</span>
                  </span>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                    AI + viri
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500 mt-1">
                  Pregled priporočil kupcem, citiranj in primerjave s tekmeci.
                </p>
              </button>

              {/* Option B: Technical only */}
              <button
                type="button"
                onClick={() => {
                  setIsMock(true);
                }}
                className={`flex-1 min-w-[200px] p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  isTechnicalMode
                    ? 'bg-white border-emerald-500/50 shadow-xs ring-1 ring-emerald-500/20'
                    : 'bg-zinc-100/60 border-zinc-200 text-zinc-500 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-zinc-900 flex items-center gap-1.5">
                    <ShieldCheck className={`w-3.5 h-3.5 ${isTechnicalMode ? 'text-emerald-600' : 'text-zinc-400'}`} />
                    <span>Tehnični GEO pregled</span>
                  </span>
                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                    0 kreditov
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500 mt-1">
                  Takojšen pregled robots.txt, llms.txt, Schema.org in WAF zaščite.
                </p>
              </button>
            </div>

            {/* Model chips (only shown when not in technical-only mode) */}
            {!isTechnicalMode && (
              <div className="pt-2 border-t border-zinc-200/60 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-zinc-500 mr-1">AI iskalniki:</span>
                {ENGINES.map((eng) => {
                  const isSelected = selectedEngines.includes(eng.id);

                  return (
                    <button
                      key={eng.id}
                      type="button"
                      onClick={() => toggleEngine(eng.id)}
                      title={eng.tooltip}
                      className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-all cursor-pointer ${
                        isSelected
                          ? eng.activeBorder
                          : 'border-slate-200 bg-white text-slate-400 hover:border-slate-300'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? eng.dotColor : 'bg-slate-300'}`} />
                      <span>{eng.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Step 4: Prompt & Query Studio (hidden in technical-only mode) */}
          {!isTechnicalMode && (
          <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/50 transition-all shadow-2xs">
            <div 
              onClick={() => setIsPromptStudioOpen(!isPromptStudioOpen)}
              className="px-4 py-3 border-b border-slate-200 bg-white flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 cursor-pointer select-none hover:bg-slate-50/70 transition-colors"
            >
              <div className="flex items-center space-x-2 min-w-0 flex-1">
                <SlidersHorizontal className="w-4 h-4 text-blue-600 shrink-0" />
                <h4 className="text-xs font-bold text-slate-900 truncate">
                  <span className="hidden sm:inline">Vprašanja za AI iskalnike</span>
                  <span className="sm:hidden">Vprašanja za AI</span>
                  {' '}
                  <span className="font-mono text-zinc-500 font-semibold">
                    ({hasRealCustomizedPrompts ? prompts.length : promptTargetCount})
                  </span>
                </h4>
              </div>

              <div className="flex items-center space-x-2 shrink-0 ml-auto" onClick={(e) => e.stopPropagation()}>
                {/* 15 vs 30 Selector right in header */}
                <div className="inline-flex p-0.5 rounded-lg bg-slate-100 border border-slate-200 text-[11px]">
                  <button
                    type="button"
                    onClick={() => handleSelectPromptTargetCount(15)}
                    className={`px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer ${
                      promptTargetCount === 15
                        ? 'bg-white text-zinc-900 shadow-2xs'
                        : 'text-zinc-500 hover:text-zinc-800'
                    }`}
                  >
                    15
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectPromptTargetCount(30)}
                    className={`px-2 py-0.5 rounded-md font-semibold transition-all cursor-pointer ${
                      promptTargetCount === 30
                        ? 'bg-white text-blue-600 shadow-2xs'
                        : 'text-zinc-500 hover:text-zinc-800'
                    }`}
                  >
                    30
                  </button>
                </div>

                {onOpenQueryBundles && (
                  <button
                    type="button"
                    onClick={onOpenQueryBundles}
                    className="inline-flex items-center space-x-1 px-2.5 py-1 text-[11px] rounded-md font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="w-3 h-3 text-blue-500 shrink-0" />
                    <span>{t('promptStudio.bundles')}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsPromptStudioOpen(!isPromptStudioOpen)}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-lg border border-slate-300/80 transition-colors cursor-pointer shrink-0"
                >
                  <span>{isPromptStudioOpen ? t('promptStudio.close') : 'Uredi vprašanja'}</span>
                  {isPromptStudioOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {!isPromptStudioOpen ? (
              hasRealCustomizedPrompts ? (
                <div 
                  onClick={() => setIsPromptStudioOpen(true)}
                  className="px-4 py-3 bg-zinc-50/60 hover:bg-zinc-100/60 transition-colors cursor-pointer flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-semibold text-zinc-900 truncate">
                      {prompts.length} vprašanj je pripravljenih
                    </span>
                    {effectiveDepartments.length > 0 && (
                      <span className="hidden sm:inline text-zinc-500 text-[11px] truncate">
                        · {effectiveDepartments.slice(0, 3).join(', ')}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-medium text-zinc-500 hover:text-zinc-800 shrink-0">
                    Prikaži →
                  </span>
                </div>
              ) : (
                <div className="px-4 py-3 text-xs flex items-center justify-between gap-3 bg-zinc-50/70">
                  <div className="flex items-center gap-2 text-zinc-600 min-w-0">
                    {isFetchingPrompts ? (
                      <Loader2 className="w-3.5 h-3.5 text-blue-600 animate-spin shrink-0" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    )}
                    <span className={promptGenError ? 'text-amber-800 font-medium' : ''}>
                      {isFetchingPrompts
                        ? `AI bere spletno stran in pripravlja ${promptTargetCount} vprašanj…`
                        : promptGenError
                        ? promptGenError
                        : `AI ob prvem kliku spodaj pripravi ${promptTargetCount} vprašanj iz vaše spletne strani (brezplačno).`}
                    </span>
                  </div>
                </div>
              )
            ) : (
              <div className="p-4 space-y-3 bg-white ">
                {hasGeneratedLivePrompts && (
                  <div className="p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-200/80 flex items-start gap-3 text-xs text-emerald-950">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <div className="font-semibold text-emerald-900">
                        Tukaj so predlagana vprašanja, ki jih je sestavil AI
                      </div>
                      <p className="text-[11px] text-emerald-800 leading-relaxed">
                        AI je pregledal vašo spletno stran in pripravil {prompts.length} nakupnih poizvedb za {brandName || 'to znamko'}. Spodaj jih lahko preverite, poljubno spremenite ali dodate svoja vprašanja.
                      </p>
                    </div>
                  </div>
                )}

                {!hasRealCustomizedPrompts && !hasGeneratedLivePrompts && (
                  <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-blue-950">
                    <div className="flex items-start gap-2.5">
                      {isFetchingPrompts ? (
                        <Loader2 className="w-4 h-4 text-blue-600 animate-spin shrink-0 mt-0.5" />
                      ) : (
                        <Sparkles className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      )}
                      <div className="space-y-0.5">
                        <div className="font-semibold text-blue-900">
                          {isFetchingPrompts
                            ? 'AI bere spletno stran in pripravlja vprašanja...'
                            : promptGenError
                            ? 'AI ni uspel pripraviti vprašanj'
                            : 'Vprašanja pripravi AI glede na vneseno spletno stran'}
                        </div>
                        <p className="text-[11px] text-blue-800/80 leading-relaxed">
                          {promptGenError
                            ? promptGenError
                            : 'Začasnih vprašanj ne uporabljamo — takoj ko vnesete povezavo podjetja, AI prebere stran in sestavi prilagojene poizvedbe.'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isFetchingPrompts || !isValidCompanyUrl(targetUrl)}
                      onClick={() => {
                        autoFetchedKeyRef.current = '';
                        void fetchPromptsFromLiveSite();
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-xs transition-all disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      {isFetchingPrompts ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>AI bere stran...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>{promptGenError ? 'Ponovi z AI' : '✦ Sestavi z AI'}</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
                {/* Generation Mode Tabs & Archetype Switcher */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200  pb-2 text-xs">
                  <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                    <button
                      type="button"
                      onClick={() => setPromptInputMode('prompts')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                        promptInputMode === 'prompts'
                          ? 'bg-zinc-900 text-white   shadow-2xs'
                          : 'text-zinc-500 hover:text-zinc-800 '
                      }`}
                    >
                      {t('promptStudio.aiQueries', { count: prompts.length })}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPromptInputMode('seo_keywords')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer flex items-center space-x-1.5 whitespace-nowrap shrink-0 ${
                        promptInputMode === 'seo_keywords'
                          ? 'bg-zinc-900 text-white   shadow-2xs'
                          : 'text-zinc-500 hover:text-zinc-800 '
                      }`}
                    >
                      <span>{t('promptStudio.seoKeywords')}</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-blue-500/10 text-blue-600  font-mono font-bold">
                        GEO Engine
                      </span>
                    </button>
                  </div>

                  {/* Archetype Mode Switcher */}
                  <div className="flex items-center p-0.5 rounded-lg bg-zinc-100  border border-zinc-200  shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentArchetype('raw_discovery');
                        if (!hasManuallyEditedPrompts) {
                          setHasGeneratedLivePrompts(false);
                          setPrompts([]);
                          autoFetchedKeyRef.current = '';
                          if (isValidCompanyUrl(targetUrl)) {
                            void fetchPromptsFromLiveSite(targetUrl, brandName, responseLanguage, promptTargetCount, 'raw_discovery');
                          }
                        }
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer flex items-center space-x-1 whitespace-nowrap shrink-0 ${
                        currentArchetype !== 'trust_reputation'
                          ? 'bg-white  text-zinc-900  shadow-2xs'
                          : 'text-zinc-500 hover:text-zinc-800 '
                      }`}
                      title={t('promptStudio.rawOrganicTitle')}
                    >
                      <span>{t('promptStudio.rawOrganic')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentArchetype('trust_reputation');
                        if (!hasManuallyEditedPrompts) {
                          setHasGeneratedLivePrompts(false);
                          setPrompts([]);
                          autoFetchedKeyRef.current = '';
                          if (isValidCompanyUrl(targetUrl)) {
                            void fetchPromptsFromLiveSite(targetUrl, brandName, responseLanguage, promptTargetCount, 'trust_reputation');
                          }
                        }
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer flex items-center space-x-1 whitespace-nowrap shrink-0 ${
                        currentArchetype === 'trust_reputation'
                          ? 'bg-white  text-amber-700  shadow-2xs'
                          : 'text-zinc-500 hover:text-zinc-800 '
                      }`}
                      title={t('promptStudio.trustVerificationTitle')}
                    >
                      <span>{t('promptStudio.trustVerification')}</span>
                    </button>
                  </div>
                </div>

                {/* Dedicated Generator Toolbar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-2.5 rounded-lg bg-slate-50/80 border border-slate-200/80 text-xs">
                  <div className="flex items-center space-x-2 text-zinc-500 text-[11px]">
                    <Sparkles className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    <span>
                      {uiLang === 'en'
                        ? `Automatically compile ${promptTargetCount} relevant purchase queries from site content`
                        : `Samodejno sestavi ${promptTargetCount} relevantnih nakupnih poizvedb iz vsebine vaše spletne strani`}
                    </span>
                  </div>

                  <div className="flex items-center space-x-2 self-end sm:self-auto shrink-0">
                    {/* 15 vs 30 Selector Pill */}
                    <div className="inline-flex p-0.5 rounded-lg bg-slate-200/70 border border-slate-300/60 text-[11px]">
                      <button
                        type="button"
                        onClick={() => handleSelectPromptTargetCount(15)}
                        className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer ${
                          promptTargetCount === 15
                            ? 'bg-white text-zinc-900 shadow-2xs'
                            : 'text-zinc-600 hover:text-zinc-900'
                        }`}
                      >
                        15 vprašanj
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectPromptTargetCount(30)}
                        className={`px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer flex items-center space-x-1 ${
                          promptTargetCount === 30
                            ? 'bg-white text-blue-600 shadow-2xs'
                            : 'text-zinc-600 hover:text-zinc-900'
                        }`}
                      >
                        <span>30 vprašanj</span>
                        <span className="text-[9px] px-1 py-0.2 rounded bg-blue-100 text-blue-700 font-bold">2x</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => fetchPromptsFromLiveSite(undefined, undefined, undefined, promptTargetCount)}
                      disabled={isFetchingPrompts || !targetUrl.trim()}
                      className="inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 text-xs rounded-lg font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-40 transition-all cursor-pointer shadow-xs whitespace-nowrap"
                    >
                      {isFetchingPrompts ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                          <span>{t('promptStudio.readingSite')}</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5 text-white shrink-0" />
                          <span>Sestavi {promptTargetCount} vprašanj</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {promptInputMode === 'seo_keywords' ? (
                  <div className="p-4 rounded-xl border border-blue-500/20 bg-blue-500/[0.03]  space-y-3">
                    <div>
                      <h5 className="text-xs font-bold text-zinc-900 ">
                        {t('promptStudio.seoConvertTitle')}
                      </h5>
                      <p className="text-xs text-zinc-500  mt-0.5">
                        {t('promptStudio.seoConvertDesc', { lang: responseLanguage.toUpperCase() })}
                      </p>
                    </div>

                    <textarea
                      rows={5}
                      maxLength={3000}
                      value={seoKeywordsInput}
                      onChange={(e) => setSeoKeywordsInput(e.target.value)}
                      placeholder={t('promptStudio.seoPlaceholder')}
                      className="w-full text-xs sm:text-sm p-3 rounded-lg bg-white  border border-zinc-200  text-zinc-900  font-mono focus:outline-none focus:border-zinc-400 leading-relaxed"
                    />

                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-zinc-400 font-mono">
                        {t('promptStudio.seoKeywordsCount', { count: seoKeywordsInput.split(/[\n,]+/).filter((k) => k.trim().length > 1).length })}
                      </span>

                      <button
                        type="button"
                        onClick={handleConvertSeoKeywords}
                        disabled={isFetchingPrompts || !seoKeywordsInput.trim()}
                        className="px-4 py-2 rounded-xl text-xs font-semibold bg-zinc-900 text-white   hover:bg-zinc-800  disabled:opacity-40 transition-all shadow-2xs inline-flex items-center space-x-1.5 cursor-pointer"
                      >
                        {isFetchingPrompts ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>{t('promptStudio.seoConverting')}</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>{t('promptStudio.seoConvertBtn')}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {lockNotification && (
                      <div className="p-2.5 rounded-lg bg-emerald-50  border border-emerald-200  text-xs text-emerald-800  flex items-center justify-between animate-in fade-in slide-in-from-top-1 duration-200">
                        <div className="flex items-center space-x-2">
                          <Check className="w-3.5 h-3.5 text-emerald-600  shrink-0" />
                          <span className="font-semibold">{lockNotification}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setLockNotification('')}
                          className="text-emerald-600 hover:text-emerald-800  p-0.5 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <div className="p-3 rounded-lg bg-blue-50/50  border border-blue-200/60  text-xs text-slate-700  space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-semibold text-blue-900  flex items-center space-x-1.5">
                          <span>{t('promptStudio.questionsSentNotice')}</span>
                        </div>
                      </div>

                      <p className="text-[11px] text-slate-600  leading-relaxed">
                        {t('promptStudio.questionsSentDesc')}
                      </p>

                      {/* Interactive Oddelki & Ponudba Bar */}
                      <div className="pt-2 border-t border-blue-200/50  space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                            <span className="text-[11px] font-bold text-emerald-800  flex items-center gap-1.5">
                              <Tag className="w-3 h-3 text-emerald-600 " />
                              <span>{t('promptStudio.detectedDepartments')}</span>
                            </span>
                            {isDepartmentsLocked ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700  border border-amber-500/30 font-bold shadow-2xs">
                                <Lock className="w-2.5 h-2.5" />
                                <span>{t('promptStudio.departmentsLockedBadge')}</span>
                              </span>
                            ) : (
                              <span className="text-[10px] text-zinc-500  font-mono">
                                {t('promptStudio.departmentsCount', { count: effectiveDepartments.length })}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                            {/* Lock/Unlock departments button */}
                            <button
                              type="button"
                              onClick={handleToggleLockDepartments}
                              className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer border shadow-2xs ${
                                isDepartmentsLocked
                                  ? 'bg-amber-500/15 text-amber-800  border-amber-500/30 hover:bg-amber-500/25'
                                  : 'bg-white  text-zinc-700  border-zinc-200  hover:bg-zinc-100 '
                              }`}
                              title={
                                isDepartmentsLocked
                                  ? t('promptStudio.unlockDepartmentsTitle')
                                  : t('promptStudio.lockDepartmentsTitle')
                              }
                            >
                              {isDepartmentsLocked ? (
                                <>
                                  <Lock className="w-3 h-3 text-amber-600 " />
                                  <span>{t('promptStudio.departmentsLockedBtn')}</span>
                                </>
                              ) : (
                                <>
                                  <Unlock className="w-3 h-3 text-zinc-500" />
                                  <span>{t('promptStudio.lockDepartmentsBtn')}</span>
                                </>
                              )}
                            </button>

                            {/* Regenerate from departments button */}
                            <button
                              type="button"
                              onClick={handleRegenerateFromDepartments}
                              disabled={isFetchingPrompts || effectiveDepartments.length === 0}
                              className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-lg text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 transition-all cursor-pointer shadow-xs"
                              title={uiLang === 'en' ? 'Generate queries targeting these chosen departments and offerings' : 'Generiraj vprašanja, usmerjena točno v te izbrane oddelke in ponudbo'}
                            >
                              {isFetchingPrompts ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                  <span>{t('promptStudio.generatingQuestions')}</span>
                                </>
                              ) : (
                                <>
                                  <Sparkles className="w-3.5 h-3.5 text-white shrink-0" />
                                  <span>{t('promptStudio.regenerateFromDepartments')}</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Interactive Category Chips */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {effectiveDepartments.map((cat, cIdx) => (
                            <span
                              key={cIdx}
                              className="inline-flex items-center pl-2 pr-1.5 py-0.5 rounded-md text-[10px] font-medium bg-emerald-500/10  text-emerald-700  border border-emerald-500/20 group hover:border-emerald-500/40 transition-colors"
                            >
                              <span>{cat}</span>
                              <button
                                type="button"
                                onClick={() => handleRemoveDepartment(cat)}
                                className="ml-1 p-0.5 rounded text-emerald-600/60  hover:text-rose-600  hover:bg-rose-500/10 transition-colors cursor-pointer"
                                title={uiLang === 'en' ? `Remove department "${cat}"` : `Odstrani oddelek "${cat}"`}
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            </span>
                          ))}

                          {/* Add department input or button */}
                          {isAddingDepartment ? (
                            <div className="inline-flex items-center space-x-1">
                              <input
                                type="text"
                                maxLength={60}
                                value={newDepartmentInput}
                                onChange={(e) => setNewDepartmentInput(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                                    e.preventDefault();
                                    handleAddDepartment();
                                  } else if (e.key === 'Escape') {
                                    setIsAddingDepartment(false);
                                  }
                                }}
                                autoFocus
                                placeholder={t('promptStudio.addDepartmentPlaceholder')}
                                className="px-2 py-0.5 text-[10px] rounded-md bg-white  border border-emerald-400 text-zinc-900  focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 w-44 shadow-2xs"
                              />
                              <button
                                type="button"
                                onClick={handleAddDepartment}
                                className="px-2 py-0.5 text-[10px] font-bold rounded-md bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer shadow-2xs"
                              >
                                {t('promptStudio.addBtn')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setIsAddingDepartment(false)}
                                className="p-0.5 text-zinc-400 hover:text-zinc-600  cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setIsAddingDepartment(true)}
                              className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-md text-[10px] font-medium border border-dashed border-emerald-500/40 text-emerald-700  hover:bg-emerald-500/10 transition-colors cursor-pointer"
                              title={uiLang === 'en' ? 'Manually add new department or offering' : 'Ročno dodaj nov oddelek ali ponudbo'}
                            >
                              <Plus className="w-2.5 h-2.5" />
                              <span>{t('promptStudio.addDepartment')}</span>
                            </button>
                          )}

                          {effectiveDepartments.length > 0 && (
                            <button
                              type="button"
                              onClick={handleClearAllDepartments}
                              className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[10px] text-zinc-500 hover:text-rose-600  hover:bg-rose-500/10 transition-colors cursor-pointer border border-transparent hover:border-rose-500/20"
                              title={uiLang === 'en' ? 'Clear all detected departments' : 'Počisti vse zaznane oddelke'}
                            >
                              <Trash2 className="w-2.5 h-2.5" />
                              <span>{t('promptStudio.clearAll')}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Prompts list header with Lock/Unlock prompts button and AI regenerate */}
                    <div className="flex items-center justify-between pt-1 px-1 flex-wrap gap-2">
                      <div className="flex items-center space-x-2">
                        <span className="text-xs font-bold text-zinc-800 ">
                          {t('promptStudio.promptsListTitle', { count: prompts.length })}
                        </span>
                        {isPromptsLocked && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-700  border border-blue-500/30 font-bold shadow-2xs">
                            <Lock className="w-2.5 h-2.5" />
                            <span>{t('promptStudio.lockedBenchmark')}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          disabled={isFetchingPrompts || !targetUrl.trim()}
                          onClick={() => fetchPromptsFromLiveSite()}
                          className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-all cursor-pointer shadow-2xs disabled:opacity-50"
                          title="Znova analiziraj spletno stran in sestavi nova vprašanja z AI"
                        >
                          {isFetchingPrompts ? (
                            <>
                              <Loader2 className="w-3 h-3 animate-spin text-blue-600" />
                              <span>AI bere...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3 h-3 text-blue-600" />
                              <span>Znova sestavi z AI</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={handleToggleLockPrompts}
                          className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer border shadow-2xs ${
                            isPromptsLocked
                              ? 'bg-blue-500/15 text-blue-700  border-blue-500/30 hover:bg-blue-500/25'
                              : 'bg-white  text-zinc-700  border-zinc-200  hover:bg-zinc-100 '
                          }`}
                          title={
                            isPromptsLocked
                              ? t('promptStudio.unlockPromptsTitle')
                              : t('promptStudio.lockPromptsTitle')
                          }
                        >
                          {isPromptsLocked ? (
                            <>
                              <Lock className="w-3 h-3 text-blue-600 " />
                              <span>{t('promptStudio.promptsLockedBtn')}</span>
                            </>
                          ) : (
                            <>
                              <Unlock className="w-3 h-3 text-zinc-500" />
                              <span>{t('promptStudio.lockPromptsBtn')}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Editable prompt rows */}
                    <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                      {prompts.length === 0 ? (
                        <div className="p-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-center text-xs text-zinc-500 space-y-1.5">
                          {isFetchingPrompts ? (
                            <div className="flex items-center justify-center gap-2 text-blue-700 font-medium">
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>AI bere {targetUrl || 'spletno stran'} in pripravlja {promptTargetCount} vprašanj...</span>
                            </div>
                          ) : promptGenError ? (
                            <div className="text-rose-600 font-medium">{promptGenError}</div>
                          ) : (
                            <span>Vnesite povezavo podjetja zgoraj — AI bo samodejno sestavil vprašanja pred začetkom skena.</span>
                          )}
                        </div>
                      ) : (
                      prompts.map((p, idx) => {
                        const badge = getIntentBadge(p.intent);
                        return (
                          <div
                            key={p.id}
                            className="flex items-center space-x-2.5 p-2.5 rounded-lg border border-slate-200  bg-slate-50/40  group focus-within:border-blue-400  focus-within:bg-white  transition-all"
                          >
                            <span className="text-[11px] font-mono font-bold text-slate-400  w-5 text-center flex-shrink-0">
                              #{idx + 1}
                            </span>

                            <span
                              className={`text-[9px] uppercase px-2 py-0.5 rounded border font-mono font-semibold flex-shrink-0 ${badge.color}`}
                            >
                              {badge.label}
                            </span>

                            <input
                              type="text"
                              maxLength={500}
                              value={p.promptText}
                              onChange={(e) => handleUpdatePromptText(p.id, e.target.value)}
                              className="flex-1 text-xs bg-transparent border-none text-slate-900  placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded leading-relaxed"
                              placeholder={t('promptStudio.customPromptPlaceholder')}
                            />

                            <button
                              type="button"
                              onClick={() => handleDeletePrompt(p.id)}
                              disabled={prompts.length <= 1}
                              className="text-slate-400 hover:text-rose-500 p-1.5 rounded transition-colors disabled:opacity-30 flex-shrink-0"
                              title={t('promptStudio.deletePromptTitle')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })
                      )}
                    </div>
                  </>
                )}

                {/* Add new prompt row */}
                <div className="flex items-center space-x-2 pt-1">
                  <input
                    type="text"
                    maxLength={500}
                    placeholder={t('promptStudio.addNewPromptPlaceholder')}
                    value={newPromptText}
                    onChange={(e) => setNewPromptText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                        e.preventDefault();
                        handleAddPrompt();
                      }
                    }}
                    className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300  bg-white  text-slate-900  placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddPrompt}
                    disabled={!newPromptText.trim()}
                    className="inline-flex items-center space-x-1 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-xs disabled:opacity-50 transition-colors flex-shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t('promptStudio.addNewPromptBtn')}</span>
                  </button>
                </div>

                {/* System Prompt Override & Reset */}
                <div className="pt-2 border-t border-slate-100  flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex-1 flex items-center space-x-2">
                    <Terminal className="w-3.5 h-3.5 text-purple-500 flex-shrink-0" />
                    <input
                      type="text"
                      maxLength={1000}
                      placeholder={t('promptStudio.systemPromptPlaceholder')}
                      value={systemPrompt}
                      onChange={(e) => setSystemPrompt(e.target.value)}
                      className="w-full px-2.5 py-1 text-[11px] rounded-md border border-slate-300  bg-white  text-slate-900  font-mono placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleResetPrompts}
                    className="inline-flex items-center space-x-1 text-[11px] text-slate-500 hover:text-slate-800  font-medium transition-colors flex-shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{t('promptStudio.resetToDefault')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
          )}

          {/* Presets & Launch CTA */}
          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {!activeCompany ? (
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 ">
                <span className="text-[11px] text-zinc-400 mr-0.5">{t('promptStudio.examples')}</span>
                {PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => handleSelectPreset(p)}
                    className="px-2.5 py-1 rounded-md text-[11px] font-mono font-medium text-zinc-700  bg-zinc-100 hover:bg-zinc-200   border border-zinc-200/80  transition-colors cursor-pointer"
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-zinc-100 text-zinc-700 border border-zinc-200/80">
                <span>
                  {isTechnicalMode
                    ? '0 kreditov (tehnični pregled)'
                    : !hasRealCustomizedPrompts
                    ? `Priprava vprašanj je brezplačna · Analiza: ${costCreditsLabel}`
                    : `Predvidena poraba: ${costCreditsLabel}`}
                </span>
                {currentUser && currentUser.role !== 'admin' && !isTechnicalMode && (
                  <span className="text-zinc-400">
                    · {remainingLabel} na voljo
                  </span>
                )}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto justify-end">
              {!activeCompany && (
                <span className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-zinc-100 text-zinc-700 border border-zinc-200/80">
                  <span>{costCreditsLabel}</span>
                  {currentUser && currentUser.role !== 'admin' && !isTechnicalMode && (
                    <span className="text-zinc-400">
                      · {remainingLabel} na voljo
                    </span>
                  )}
                </span>
              )}

              {!hasRealCustomizedPrompts && !isTechnicalMode ? (
                <button
                  type="button"
                  onClick={() => fetchPromptsFromLiveSite()}
                  disabled={isLoading || isFetchingPrompts || !targetUrl.trim()}
                  className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-5 py-2.5 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-40 shadow-sm transition-all transform active:scale-[0.99] cursor-pointer"
                >
                  {isFetchingPrompts ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{uiLang === 'en' ? 'Preparing prompts...' : 'AI pripravlja vprašanja...'}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5 text-blue-200" />
                      <span>{uiLang === 'en' ? `Prepare ${promptTargetCount} Prompts with AI` : `Pripravi ${promptTargetCount} vprašanj z AI`}</span>
                      <ArrowRight className="w-3.5 h-3.5 ml-0.5" />
                    </>
                  )}
                </button>
              ) : isTechnicalMode ? (
                <button
                  type="button"
                  onClick={() => executeStartAudit(true)}
                  disabled={isLoading || !targetUrl.trim()}
                  className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-5 py-2.5 rounded-lg text-xs font-semibold text-white bg-zinc-950 hover:bg-zinc-800 disabled:opacity-40 shadow-sm transition-all transform active:scale-[0.99] cursor-pointer"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{uiLang === 'en' ? 'Running technical audit...' : 'Izvajam tehnični pregled...'}</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Zaženi tehnični pregled (0 kreditov)</span>
                      <ArrowRight className="w-3.5 h-3.5 ml-0.5" />
                    </>
                  )}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => executeStartAudit(false)}
                    disabled={isLoading || isFetchingPrompts || !targetUrl.trim()}
                    className="w-full sm:w-auto inline-flex items-center justify-center px-3.5 py-2.5 rounded-lg text-xs font-semibold text-zinc-700 bg-white hover:bg-zinc-50 border border-zinc-200 disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    {uiLang === 'en' ? `Review prompts (${prompts.length})` : `Preglej vprašanja (${prompts.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenConfirm(true)}
                    disabled={isLoading || isFetchingPrompts || !targetUrl.trim()}
                    className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-5 py-2.5 rounded-lg text-xs font-semibold text-white bg-zinc-950 hover:bg-zinc-800 disabled:opacity-40 shadow-sm transition-all transform active:scale-[0.99] cursor-pointer"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>{uiLang === 'en' ? 'Starting audit...' : 'Zaganjam analizo...'}</span>
                      </>
                    ) : (
                      <>
                        <Rocket className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{uiLang === 'en' ? `Run Audit (${prompts.length})` : `Zaženi analizo (${prompts.length})`}</span>
                        <ArrowRight className="w-3.5 h-3.5 ml-0.5" />
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        </form>
      </div>

      {/* Confirmation Modal Popup */}
      {isConfirmModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm overscroll-y-contain flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => setIsConfirmModalOpen(false)}
        >
          <div
            className="surface-card max-w-md w-full rounded-2xl shadow-2xl border border-zinc-200/90 p-6 space-y-5 animate-in zoom-in-95 duration-150 text-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center space-x-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-xs ${
                  isTechnicalMode
                    ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                    : 'bg-blue-500/10 text-blue-600 border border-blue-500/20'
                }`}>
                  {isTechnicalMode ? <ShieldCheck className="w-5 h-5" /> : <Rocket className="w-5 h-5" />}
                </div>
                <div>
                  <h3 className="text-base font-bold text-zinc-900">
                    {isTechnicalMode ? t('confirmModal.techTitle') : t('confirmModal.title')}
                  </h3>
                  <p className="text-xs text-zinc-500">
                    {t('confirmModal.subtitle')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsConfirmModalOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Parameter summary list */}
            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-2 text-xs">
              <div className="flex items-center justify-between py-1 border-b border-zinc-200/50">
                <span className="text-zinc-500 font-medium">{t('confirmModal.website')}</span>
                <span className="font-mono font-semibold text-zinc-800 truncate max-w-[220px]">
                  {targetUrl.startsWith('http') ? targetUrl : `https://${targetUrl}`}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-zinc-200/50">
                <span className="text-zinc-500 font-medium">{t('confirmModal.brand')}</span>
                <span className="font-semibold text-zinc-800">
                  {brandName || inferBrandFromUrl(targetUrl) || (uiLang === 'en' ? 'Brand' : 'Znamka')}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-zinc-200/50">
                <span className="text-zinc-500 font-medium">{t('confirmModal.queriesCount')}</span>
                <span className="font-mono font-bold text-zinc-900">
                  {isTechnicalMode ? '0 poizvedb (Tehnični pregled)' : `${prompts.length} ${t('confirmModal.queriesUnit')}`}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-zinc-200/50">
                <span className="text-zinc-500 font-medium">{t('confirmModal.includedEngines')}</span>
                <span className="font-semibold text-zinc-800">
                  {isTechnicalMode ? t('confirmModal.noModelsCost') : sanitizeEngines(selectedEngines).map(e => e.toUpperCase()).join(', ')}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-zinc-200/50">
                <span className="text-zinc-500 font-medium">{t('confirmModal.analysisMode')}</span>
                <span className="font-medium text-zinc-800">
                  {isTechnicalMode ? '⚡ Hitri tehnični pregled' : currentArchetype === 'trust_reputation' ? t('confirmModal.trustVerification') : t('confirmModal.rawOrganic')}
                </span>
              </div>

              {competitors.length > 0 && !isTechnicalMode && (
                <div className="flex items-center justify-between py-1 border-b border-zinc-200/50">
                  <span className="text-zinc-500 font-medium">{t('confirmModal.competitors')}</span>
                  <span className="font-medium text-zinc-800 truncate max-w-[200px]">
                    {competitors.join(', ')}
                  </span>
                </div>
              )}

              {/* Exact credit usage breakdown */}
              <div className="flex items-center justify-between py-1 border-b border-zinc-200/50">
                <span className="text-zinc-500 font-medium">Poraba kreditov:</span>
                <span className="font-mono font-bold text-zinc-900">
                  {costCredits === 0 ? (
                    <span className="text-emerald-600 font-semibold">0 kreditov (Brezplačno)</span>
                  ) : (
                    <span className="text-zinc-900 font-bold">{costCreditsLabel}</span>
                  )}
                </span>
              </div>

              {currentUser && currentUser.role !== 'admin' && (
                <div className="flex items-center justify-between pt-1">
                  <span className="text-zinc-500 font-medium">Stanje na računu:</span>
                  <span className="text-zinc-700">
                    <strong className="text-zinc-900">{remainingLabel}</strong> kreditov 
                    <span className="text-zinc-400 text-[11px] ml-1">
                      (po analizi: ~{afterLabel} kreditov)
                    </span>
                  </span>
                </div>
              )}
            </div>

            {/* Action buttons */}
            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setIsConfirmModalOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-zinc-600 hover:bg-zinc-100 border border-zinc-200 transition-colors cursor-pointer"
              >
                {t('confirmModal.cancel')}
              </button>

              <button
                type="button"
                onClick={handleConfirmAndStart}
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-lg text-xs font-semibold text-white bg-zinc-950 hover:bg-zinc-800 transition-colors shadow-sm cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {costCredits === 0 ? 'Potrdi in zaženi brezplačno' : `Potrdi in porabi ${costCreditsLabel}`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}