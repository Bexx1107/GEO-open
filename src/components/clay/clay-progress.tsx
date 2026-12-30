import * as React from 'react';

type ClayProgressProps = {
  /** 0–100. */
  value: number;
  /** Optional benchmark marker position (0–100). */
  marker?: number;
  tone?: 'lavender' | 'mint' | 'peach' | 'sky' | 'butter' | 'rose';
  size?: 'sm' | 'md';
  className?: string;
};

const TONE: Record<NonNullable<ClayProgressProps['tone']>, string> = {
  lavender: 'var(--clay-lavender)',
  mint: 'var(--clay-mint)',
  peach: 'var(--clay-peach)',
  sky: 'var(--clay-sky)',
  butter: 'var(--clay-butter)',
  rose: 'var(--clay-rose)',
};

/**
 * Sunken track + raised fill. The fill gets a soft inner highlight so it
 * reads as a rounded clay rod rather than a flat bar.
 */
export function ClayProgress({
  value,
  marker,
  tone = 'lavender',
  size = 'md',
  className = '',
}: ClayProgressProps) {
  const pct = Math.max(0, Math.min(100, value));
  const h = size === 'sm' ? 'h-2' : 'h-3';
  return (
    <div className={['relative w-full', className].filter(Boolean).join(' ')}>
      <div
        className={['clay-sunken-sm w-full overflow-hidden rounded-full', h].join(' ')}
        style={{ borderRadius: 9999 }}
      >
        <div
          className="h-full transition-[width] duration-500 ease-out"
          style={{
            width: `${pct}%`,
            background: `linear-gradient(180deg, rgba(255,255,255,0.35), rgba(255,255,255,0) 55%), ${TONE[tone]}`,
            boxShadow: '0 1px 2px rgba(16,24,40,0.12)',
            borderRadius: pct >= 99 ? 9999 : '0 9999px 9999px 0',
          }}
        />
      </div>
      {typeof marker === 'number' && (
        <span
          className="absolute top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full bg-[var(--clay-ink-muted)]/60"
          style={{ left: `calc(${Math.max(0, Math.min(100, marker))}% - 1px)` }}
          aria-hidden
        />
      )}
    </div>
  );
}
