import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        display: [
          'Archivo',
          '-apple-system',
          'BlinkMacSystemFont',
          'Inter',
          'sans-serif',
        ],
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        mono: [
          'IBM Plex Mono',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
      /* Clay OS aliases — lets components write `bg-clay-surface`,
         `rounded-clay`, `shadow-clay-md` instead of raw CSS vars. */
      colors: {
        clay: {
          bg: 'var(--clay-bg)',
          surface: 'var(--clay-surface)',
          'surface-2': 'var(--clay-surface-2)',
          sunken: 'var(--clay-sunken)',
          'sunken-deep': 'var(--clay-sunken-deep)',
          border: 'var(--clay-border)',
          'border-strong': 'var(--clay-border-strong)',
          ink: 'var(--clay-ink)',
          'ink-soft': 'var(--clay-ink-soft)',
          'ink-muted': 'var(--clay-ink-muted)',
          accent: 'var(--clay-accent)',
        },
        viz: {
          1: 'var(--viz-1)',
          2: 'var(--viz-2)',
          3: 'var(--viz-3)',
          4: 'var(--viz-4)',
          5: 'var(--viz-5)',
          6: 'var(--viz-6)',
          7: 'var(--viz-7)',
          8: 'var(--viz-8)',
          good: 'var(--viz-good)',
          warn: 'var(--viz-warn)',
          bad: 'var(--viz-bad)',
        },
      },
      borderRadius: {
        clay: 'var(--clay-radius)',
        'clay-sm': 'var(--clay-radius-sm)',
        'clay-xs': 'var(--clay-radius-xs)',
        'clay-lg': 'var(--clay-radius-lg)',
      },
      boxShadow: {
        'clay-sm': 'var(--clay-shadow-out-sm)',
        'clay-md': 'var(--clay-shadow-out)',
        'clay-soft': 'var(--clay-shadow-soft)',
        'clay-in': 'var(--clay-shadow-in)',
        'clay-in-sm': 'var(--clay-shadow-in-sm)',
      },
      gap: {
        clay: 'var(--clay-gap)',
        'clay-sm': 'var(--clay-gap-sm)',
        'clay-lg': 'var(--clay-gap-lg)',
      },
    },
  },
  plugins: [],
};
export default config;