import type { CSSProperties } from 'react';

// ─── Dashboard Chart Theme — minimal 4-color core + accents ───
// Core 4: blue (primary), emerald (positive), amber (warning), rose (negative)
// Neutral: zinc/slate for text, borders, surfaces
// Accents: engine dots + category-group chips (only for "certain things")

export const CHART_COLORS = {
  // Core 4 — Apple system colors (refined, high-contrast)
  primary: '#0a84ff', // blue
  positive: '#34c759', // green
  warning: '#ff9f0a', // orange
  negative: '#64748b', // muted slate (was red)

  // Neutral — Apple system gray scale
  grid: 'rgba(16,24,40,0.08)',
  axis: '#8e8e93',
  text: '#3c3c43',
  muted: '#aeaeb2',

  // Accents — engine dots
  engine: {
    chatgpt: '#34c759', // green
    perplexity: '#0a84ff', // blue
    gemini: '#5e5ce6', // indigo
    claude: '#ff9f0a', // orange
    copilot: '#0078d4', // microsoft blue
    ollama: '#bf5af2', // purple
    google_aio: '#ffd60a', // yellow
    google_aimode: '#8b5cf6', // violet
  } as Record<string, string>,

  // Accents — category group chips
  categoryGroup: {
    Vsebina: '#5e5ce6', // indigo
    Podatki: '#0a84ff', // blue
    Avtoriteta: '#34c759', // green
    Tehnika: '#ff9f0a', // orange
    Konkurenca: '#bf5af2', // purple
  } as Record<string, string>,

  // Palette aliases — readable names for the accent colours.
  // Same values as the semantic keys above; use whichever reads better.
  lavender: '#5e5ce6',
  mint: '#34c759',
  peach: '#ff9f0a',
  sky: '#0a84ff',
  butter: '#ffd60a',
  rose: '#64748b',
  sage: '#30d158',
  lilac: '#bf5af2',
};

// Score → color mapping (for gauges, bars, badges)
export function scoreColor(score: number): string {
  if (score >= 85) return CHART_COLORS.positive;
  if (score >= 70) return CHART_COLORS.primary;
  if (score >= 50) return CHART_COLORS.warning;
  return CHART_COLORS.warning;
}

// Grade → color mapping
export function gradeColor(grade: string): string {
  switch (grade) {
    case 'A':
      return CHART_COLORS.positive;
    case 'B':
      return CHART_COLORS.primary;
    case 'C':
      return CHART_COLORS.warning;
    case 'D':
    case 'F':
      return CHART_COLORS.warning;
    default:
      return CHART_COLORS.muted;
  }
}

// Engine → color
export function engineColor(engine: string): string {
  return CHART_COLORS.engine[engine] || CHART_COLORS.muted;
}

// Category group → color
export function categoryGroupColor(group: string): string {
  return CHART_COLORS.categoryGroup[group] || CHART_COLORS.primary;
}

// ─── Shared series palette (ordered, for multi-series charts) ───
export const CHART_PALETTE = [
  CHART_COLORS.primary, // blue
  CHART_COLORS.positive, // green
  CHART_COLORS.warning, // orange
  CHART_COLORS.negative, // red
  '#5e5ce6', // indigo
  '#bf5af2', // purple
  '#ffd60a', // yellow
  '#30d158', // green-2
];

export function seriesColor(index: number): string {
  return CHART_PALETTE[index % CHART_PALETTE.length];
}

// ─── Recharts shared props (keeps every chart visually identical) ───
export const AXIS_PROPS = {
  stroke: CHART_COLORS.axis,
  tick: { fill: CHART_COLORS.axis, fontSize: 11 },
  tickLine: false,
  axisLine: false,
} as const;

export const GRID_PROPS = {
  stroke: CHART_COLORS.grid,
  strokeDasharray: '3 3',
  vertical: false,
} as const;

export const TOOLTIP_STYLE: CSSProperties = {
  borderRadius: 14,
  border: 'none',
  background: 'var(--clay-surface)',
  boxShadow: 'var(--clay-shadow-out-sm)',
  fontSize: 12,
  padding: '8px 12px',
};

export const TOOLTIP_LABEL_STYLE: CSSProperties = {
  color: CHART_COLORS.text,
  fontWeight: 600,
  marginBottom: 4,
};

// Heatmap: value 0–100 → background color (transparent → solid)
export function heatColor(value: number, base: string = CHART_COLORS.primary): string {
  const clamped = Math.max(0, Math.min(100, value));
  const alpha = 0.08 + (clamped / 100) * 0.82;
  return hexToRgba(base, alpha);
}

export function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
