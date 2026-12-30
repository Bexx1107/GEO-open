'use client';

import React from 'react';
import { scoreColor } from '@/lib/chart-theme';

export interface BulletDatum {
  label: string;
  /** Actual value. */
  value: number;
  /** Target marker position. */
  target?: number;
  /** Qualitative range end (e.g. "good" threshold). */
  max?: number;
  /** Optional secondary line under the label. */
  sub?: string;
}

export interface BulletChartProps {
  data: BulletDatum[];
  /** Upper bound of the scale. Defaults to 100. */
  domainMax?: number;
  /** Value suffix in the readout (e.g. '%'). */
  suffix?: string;
  className?: string;
}

/**
 * Bullet chart — compact "value vs. target vs. range" rows.
 *
 * Far denser than a bar chart: each row encodes actual, target, and the
 * qualitative range in a single horizontal track. Ideal for score tables.
 */
export function BulletChart({
  data,
  domainMax = 100,
  suffix = '',
  className = '',
}: BulletChartProps) {
  if (!data || data.length === 0) {
    return <div className="clay-muted py-6 text-center text-xs">—</div>;
  }

  return (
    <div className={['space-y-2.5', className].filter(Boolean).join(' ')}>
      {data.map((d) => {
        const max = d.max ?? domainMax;
        const pct = Math.max(0, Math.min(100, (d.value / max) * 100));
        const targetPct =
          typeof d.target === 'number'
            ? Math.max(0, Math.min(100, (d.target / max) * 100))
            : null;
        const color = scoreColor(d.value);

        return (
          <div key={d.label} className="group">
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <span className="clay-body truncate text-[11px] font-medium">{d.label}</span>
              <span className="num-mono shrink-0 text-[11px] font-bold" style={{ color }}>
                {d.value}
                {suffix}
                {targetPct !== null && (
                  <span className="clay-muted ml-1 font-normal">
                    / {d.target}
                    {suffix}
                  </span>
                )}
              </span>
            </div>
            <div className="clay-inset-track relative h-2 w-full overflow-hidden" style={{ borderRadius: 9999 }}>
              <div
                className="h-full transition-[width] duration-500 ease-out"
                style={{
                  width: `${pct}%`,
                  backgroundColor: color,
                  borderRadius: pct >= 99 ? 9999 : '0 9999px 9999px 0',
                }}
              />
              {targetPct !== null && (
                <span
                  className="absolute top-0 h-full w-[2px] bg-[var(--clay-ink)] opacity-70"
                  style={{ left: `${targetPct}%` }}
                  aria-hidden
                />
              )}
            </div>
            {d.sub && <p className="clay-muted mt-0.5 text-[10px]">{d.sub}</p>}
          </div>
        );
      })}
    </div>
  );
}
