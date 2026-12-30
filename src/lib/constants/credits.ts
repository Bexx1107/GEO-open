// ─── CREDITS: single source of truth ───
// 1 credit = $0.005 of REAL API cost. Credits charged for any action are derived
// from the measured cost (see pricing.ts), so the cost-per-credit is constant and
// the margin guarantee holds regardless of which model/engine was used.

export const CREDIT_COST_USD = 0.005;
export const CREDITS_PER_USD = 1 / CREDIT_COST_USD; // 200

/** Cap for users without an active paid subscription (trial / invite accounts) = 150 credits. */
export const TRIAL_SPEND_LIMIT_USD = 0.75;

/** Minimum price we may ever charge per credit (EUR) → keeps >= 50% worst-case margin. */
export const MIN_PRICE_PER_CREDIT_EUR = 0.0094;

/** Credits shown to the user for a given real USD cost (never below 0). */
export function usdToCredits(usd: number): number {
  return Math.max(0, Math.round((Number(usd) || 0) * CREDITS_PER_USD));
}

/** Credits charged for one action: rounded UP so we never under-charge. */
export function chargeCredits(costUsd: number): number {
  const c = Number(costUsd) || 0;
  return c <= 0 ? 0 : Math.max(1, Math.ceil(c * CREDITS_PER_USD - 1e-9));
}

export function creditsToUsd(credits: number): number {
  return Math.max(0, (Number(credits) || 0) * CREDIT_COST_USD);
}

export function formatCredits(credits: number): string {
  return Math.round(credits).toLocaleString('sl-SI');
}

/** Single source of truth for every UI that shows a user's credit balance. */
export function getUserCredits(user?: {
  role?: string;
  spendLimitUsd?: number;
  currentSpendUsd?: number;
  bonusBalanceUsd?: number;
  remainingUsd?: number;
} | null): { unlimited: boolean; monthly: number; used: number; bonus: number; remaining: number; total: number } {
  if (!user) return { unlimited: false, monthly: 0, used: 0, bonus: 0, remaining: 0, total: 0 };
  if (user.role === 'admin') return { unlimited: true, monthly: 0, used: 0, bonus: 0, remaining: 0, total: 0 };
  const limit = user.spendLimitUsd ?? TRIAL_SPEND_LIMIT_USD;
  const spent = user.currentSpendUsd ?? 0;
  const bonusUsd = user.bonusBalanceUsd ?? 0;
  const remainingUsd = user.remainingUsd ?? Math.max(0, limit - spent) + bonusUsd;
  const monthly = usdToCredits(limit);
  const bonus = usdToCredits(bonusUsd);
  return {
    unlimited: false,
    monthly,
    used: usdToCredits(Math.min(spent, limit)),
    bonus,
    remaining: usdToCredits(remainingUsd),
    total: monthly + bonus,
  };
}

// ─── TOP-UP PACKS (priced above MIN_PRICE_PER_CREDIT_EUR) ───

export interface CreditPack {
  id: 'credits_1000' | 'credits_3000';
  credits: number;
  priceEur: number;
  label: string;
}

// Priced strictly above Štart's per-credit rate (€0.0150/cr) so top-ups never undercut monthly plans (no arbitrage)
export const CREDIT_PACKS: CreditPack[] = [
  { id: 'credits_1000', credits: 1000, priceEur: 17, label: '1.000 kreditov' },
  { id: 'credits_3000', credits: 3000, priceEur: 48, label: '3.000 kreditov' },
];

export function getCreditPack(id: string): CreditPack | undefined {
  return CREDIT_PACKS.find((p) => p.id === id);
}

/** Purchased credits stay valid this long (months). Monthly plan credits do not roll over. */
export const TOPUP_VALIDITY_MONTHS = 12;

// ─── TYPICAL ACTION PRICES (for UI hints; real charge is cost-based) ───

export const TYPICAL_CREDITS = {
  fullAudit: 125,
  miniAudit: 40,
  copilotQuestion: 1,
  optimizer: 1,
} as const;
