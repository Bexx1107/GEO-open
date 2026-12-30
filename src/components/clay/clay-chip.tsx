import * as React from 'react';

type ClayChipProps = React.HTMLAttributes<HTMLSpanElement> & {
  tone?: 'neutral' | 'lavender' | 'mint' | 'peach' | 'sky' | 'butter' | 'rose';
  /** Renders a small leading dot in the tone colour. */
  dot?: boolean;
  size?: 'sm' | 'md';
};

const TONE: Record<NonNullable<ClayChipProps['tone']>, { bg: string; fg: string; dot: string }> = {
  neutral: { bg: 'rgba(16,24,40,0.06)', fg: 'var(--clay-ink-soft)', dot: '#8e8e93' },
  lavender: { bg: 'rgba(94,92,230,0.14)', fg: '#4a49c4', dot: 'var(--clay-lavender)' },
  mint: { bg: 'rgba(52,199,89,0.16)', fg: '#1f8a3d', dot: 'var(--clay-mint)' },
  peach: { bg: 'rgba(255,159,10,0.16)', fg: '#b26a00', dot: 'var(--clay-peach)' },
  sky: { bg: 'rgba(10,132,255,0.14)', fg: '#0a6cd4', dot: 'var(--clay-sky)' },
  butter: { bg: 'rgba(255,214,10,0.18)', fg: '#9a7a00', dot: 'var(--clay-butter)' },
  rose: { bg: 'rgba(100,116,139,0.14)', fg: '#475569', dot: 'var(--clay-rose)' },
};

/**
 * Small status/filter pill. Flat (not raised) so it can sit on cards
 * without breaking the elevation rule.
 */
export function ClayChip({
  tone = 'neutral',
  dot = false,
  size = 'sm',
  className = '',
  children,
  ...rest
}: ClayChipProps) {
  const t = TONE[tone];
  return (
    <span
      className={[
        'inline-flex items-center justify-center rounded-full font-medium whitespace-nowrap shrink-0 leading-none',
        size === 'sm' ? 'h-6 px-2.5 text-[11px] gap-1.5' : 'h-7 px-3 text-[12px] gap-2',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ backgroundColor: t.bg, color: t.fg }}
      {...rest}
    >
      {dot && (
        <span
          className="inline-block h-1.5 w-1.5 rounded-full shrink-0"
          style={{ backgroundColor: t.dot }}
        />
      )}
      {children}
    </span>
  );
}
