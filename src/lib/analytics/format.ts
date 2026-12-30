// ─── FORMATTERS (single source of truth, Slovenian-first) ───
// Every number/date/currency in the dashboard goes through here so the
// whole app formats consistently. Locale is sl-SI (decimal comma,
// dot thousands separator, EUR).

const LOCALE = 'sl-SI';

const nf = (digits: number) =>
  new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

/** 1234.5 → "1.234,5" */
export function formatNumber(n: number | null | undefined, digits = 0): string {
  if (n == null || !Number.isFinite(n)) return '—';
  return nf(digits).format(n);
}

/** 1234567 → "1,2 mio" · 340000 → "340 tis." */
export function formatCompact(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return '—';
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${nf(1).format(n / 1_000_000)} mio`;
  if (abs >= 1_000) return `${nf(0).format(n / 1_000)} tis.`;
  return nf(0).format(n);
}

/** 0.734 → "73 %" (input is 0–100 already, not 0–1) */
export function formatPercent(n: number | null | undefined, digits = 0): string {
  if (n == null || !Number.isFinite(n)) return '—';
  return `${nf(digits).format(n)} %`;
}

/** 12.3456 → "12,35 €" */
export function formatCurrency(n: number | null | undefined, digits = 2): string {
  if (n == null || !Number.isFinite(n)) return '—';
  return `${nf(digits).format(n)} €`;
}

/** GEO scores read best with one decimal. */
export function formatScore(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return '—';
  return nf(1).format(n);
}

/** Signed delta: 3.2 → "+3,2" · -1.4 → "−1,4" (true minus sign) */
export function formatDelta(n: number | null | undefined, digits = 1): string {
  if (n == null || !Number.isFinite(n)) return '—';
  const sign = n > 0 ? '+' : n < 0 ? '−' : '';
  return `${sign}${nf(digits).format(Math.abs(n))}`;
}

/** Token counts: 1_200_000 → "1,2 mio" */
export function formatTokens(n: number | null | undefined): string {
  return formatCompact(n);
}

/** ISO → "12. 3. 2026" */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
  }).format(d);
}

/** ISO → "12. 3. 2026, 14:30" */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

/** ISO → "pred 3 dnevi" · "pred 2 urama" · "pravkar" */
export function formatRelative(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';

  const rtf = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' });
  const diffMs = d.getTime() - Date.now();
  const sec = Math.round(diffMs / 1000);
  const abs = Math.abs(sec);

  if (abs < 45) return 'pravkar';
  if (abs < 3600) return rtf.format(Math.round(sec / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(sec / 3600), 'hour');
  if (abs < 2592000) return rtf.format(Math.round(sec / 86400), 'day');
  if (abs < 31536000) return rtf.format(Math.round(sec / 2592000), 'month');
  return rtf.format(Math.round(sec / 31536000), 'year');
}

/** Short axis label: "12. 3." */
export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'numeric' }).format(d);
}

// ─── Derived helpers ───

export type Grade = 'A' | 'B' | 'C' | 'D' | 'F';

/** Standard GEO grade bands. */
export function gradeFromScore(score: number | null | undefined): Grade {
  if (score == null || !Number.isFinite(score)) return 'F';
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 55) return 'C';
  if (score >= 40) return 'D';
  return 'F';
}

export type Tone = 'mint' | 'sky' | 'butter' | 'peach' | 'rose';

/** Grade → clay tone, used for chips and bars. */
export function gradeTone(grade: Grade): Tone {
  switch (grade) {
    case 'A':
      return 'mint';
    case 'B':
      return 'sky';
    case 'C':
      return 'butter';
    case 'D':
      return 'peach';
    default:
      return 'peach';
  }
}

export type DeltaTone = 'up' | 'down' | 'flat';

export function deltaTone(delta: number | null | undefined): DeltaTone {
  if (delta == null || !Number.isFinite(delta) || Math.abs(delta) < 0.05) return 'flat';
  return delta > 0 ? 'up' : 'down';
}

/** Slovenian labels for the delta tones. */
export const DELTA_LABEL: Record<DeltaTone, string> = {
  up: 'rast',
  down: 'padec',
  flat: 'brez sprememb',
};

// ─── Math helpers (kept here so charts don't re-implement them) ───

export function clamp(n: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, n));
}

export function safeDiv(a: number, b: number, fallback = 0): number {
  if (!b || !Number.isFinite(b)) return fallback;
  return a / b;
}

export function mean(values: number[]): number {
  const clean = values.filter((v) => Number.isFinite(v));
  if (!clean.length) return 0;
  return clean.reduce((s, v) => s + v, 0) / clean.length;
}

export function median(values: number[]): number {
  const clean = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!clean.length) return 0;
  const mid = Math.floor(clean.length / 2);
  return clean.length % 2 ? clean[mid] : (clean[mid - 1] + clean[mid]) / 2;
}
