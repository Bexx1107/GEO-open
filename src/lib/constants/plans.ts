import { creditsToUsd } from './credits';

export interface PlanDefinition {
  id: 'individual' | 'pro' | 'agency';
  name: string;
  badge: string;
  tagline: string;
  priceMonthlyEur: number;
  priceYearlyEur: number;
  stripePriceMonthlyId: string;
  stripePriceYearlyId: string;
  maxSites: number;
  /** Monthly credit allowance (1 credit = $0.005 real cost). */
  monthlyCredits: number;
  /** Derived cost cap in USD stored in users.spend_limit_usd. */
  spendLimitUsd: number;
  /** Opt-in automatic monitoring cadence (every N days; OFF by default, draws from user's credit pool). */
  monitoringIntervalDays: number;
  competitorsPerSite: number | 'unlimited';
  isPopular?: boolean;
  features: string[];
  ctaLabel: string;
}

export type PlanId = PlanDefinition['id'];

export const GEO_PLANS: Record<PlanId, PlanDefinition> = {
  individual: {
    id: 'individual',
    name: 'Štart',
    badge: '👤 Posameznik / Trgovina',
    tagline: 'Idealno za manjša podjetja, lokalne ponudnike in posamezne spletne trgovine.',
    priceMonthlyEur: 24,
    priceYearlyEur: 240,
    stripePriceMonthlyId: '',
    stripePriceYearlyId: '',
    maxSites: 1,
    monthlyCredits: 1600,
    spendLimitUsd: creditsToUsd(1600),
    monitoringIntervalDays: 3,
    competitorsPerSite: 3,
    isPopular: false,
    ctaLabel: 'Izberi Štart (24€ / mesec)',
    features: [
      '1 spletno mesto / blagovna znamka',
      '1.600 kreditov / mesec (~12 polnih 4-AI analiz ali ~21 analiz brez Copilota)',
      'Vseh 6 AI iskalnikov: ChatGPT, Gemini, Perplexity, Copilot + opcijska Google AIO & AI Mode',
      'Opcijski avtomatski monitoring na 3 dni (privzeto izklopljen — ~410 kr/m iz paketa, ostane ~9 analiz)',
      'Brez presenečenj: pri 0 kreditih se analize in monitoring varno ustavijo',
      'Avtomatska zaznava tekmecev in primerjava tržnega deleža (Share of Model)',
      'Tehnični crawler (llms.txt, Schema.org, robots.txt) — 0 kreditov',
      'GEO Copilot (1 kredit na vprašanje) in 1-klik popravki kode',
      'Direktorska PDF poročila za upravo in naročnike',
      'Dokup dodatnih kreditov kadarkoli (veljajo 12 mesecev)',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    badge: '🚀 Rastoča podjetja',
    tagline: 'Za rastoča podjetja, več blagovnih znamk in regijske trge (.si, .hr, .de).',
    priceMonthlyEur: 79,
    priceYearlyEur: 790,
    stripePriceMonthlyId: '',
    stripePriceYearlyId: '',
    // Soft cap 1000 protects DB/UI against runaway automation while displaying as unlimited (∞) in UI
    maxSites: 1000,
    monthlyCredits: 5500,
    spendLimitUsd: creditsToUsd(5500),
    monitoringIntervalDays: 3,
    competitorsPerSite: 8,
    isPopular: true,
    ctaLabel: 'Izberi Pro (79€ / mesec)',
    features: [
      'Neomejeno spletnih mest / znamk v bazi za ročne analize',
      '5.500 kreditov / mesec (~44 polnih 4-AI analiz ali ~74 analiz brez Copilota)',
      'Vseh 6 AI iskalnikov: ChatGPT, Gemini, Perplexity, Copilot + opcijska Google AIO & AI Mode',
      'Opcijski monitoring na 3 dni za izbrana mesta (privzeto izklopljen — ~410 kr/m na mesto iz kreditov)',
      'Brez presenečenj: pri 0 kreditih se vse operacije varno ustavijo',
      'Podrobna analiza tekmecev (Share of Model, Win Rate #1, uvrstitve med top 3)',
      'Neomejena zgodovina & primerjava trendov (Rank Drift)',
      'Direktorska PDF poročila, tehnični pregledi (0 kreditov) in GEO Copilot',
      'Prednostna obdelava skenov in dokup kreditov kadarkoli',
    ],
  },
  agency: {
    id: 'agency',
    name: 'Agencija',
    badge: '🏢 Agencije & Studii',
    tagline: 'Za digitalne, SEO in razvojne agencije, ki upravljajo GEO vidnost svojih naročnikov.',
    priceMonthlyEur: 159,
    priceYearlyEur: 1590,
    stripePriceMonthlyId: '',
    stripePriceYearlyId: '',
    // Soft cap 1000 protects DB/UI against runaway automation while displaying as unlimited (∞) in UI
    maxSites: 1000,
    monthlyCredits: 12000,
    spendLimitUsd: creditsToUsd(12000),
    monitoringIntervalDays: 3,
    competitorsPerSite: 'unlimited',
    isPopular: false,
    ctaLabel: 'Izberi Agencija (159€ / mesec)',
    features: [
      'Neomejeno naročnikov v bazi brez doplačil po mestu (za ročne analize in CRM)',
      '12.000 kreditov / mesec (~96 polnih 4-AI analiz ali ~162 analiz brez Copilota)',
      'Vseh 6 AI iskalnikov: ChatGPT, Gemini, Perplexity, Copilot + opcijska Google AIO & AI Mode',
      'Opcijski monitoring na 3 dni za izbrane stranke (privzeto izklopljen — ~410 kr/m na mesto iz kreditov)',
      'Whitelabel PDF poročila na 1 klik z vašo blagovno znamko (naziv, slogan, kontakti)',
      'Agencijski portal (Portfolio Command Center) in primerjava celotnega portfelja',
      'Neomejeno tekmecev na spletno mesto & neomejena zgodovina trendov',
      'Brez avtomatskih doplačil · prednostna obdelava & lokalna podpora',
      'Dokup dodatnih kreditov kadarkoli (veljajo 12 mesecev)',
    ],
  },
};

/** Safe lookup used by DB/stripe/admin code so limits are defined in exactly one place. */
export function getPlanLimits(plan: string | undefined | null): {
  maxSites: number;
  spendLimitUsd: number;
  monthlyCredits: number;
  monitoringIntervalDays: number;
} {
  const p = GEO_PLANS[(plan as PlanId) in GEO_PLANS ? (plan as PlanId) : 'individual'];
  return {
    maxSites: p.maxSites,
    spendLimitUsd: p.spendLimitUsd,
    monthlyCredits: p.monthlyCredits,
    monitoringIntervalDays: p.monitoringIntervalDays,
  };
}
