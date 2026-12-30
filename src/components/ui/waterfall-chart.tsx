'use client';

import React from 'react';
import { CHART_COLORS } from '@/lib/chart-theme';

export interface WaterfallStep {
  label: string;
  /** Signed contribution. Positive raises the running total, negative lowers it. */
  value: number;
  /** Render as a summary column (absolute total, not a delta). */
  total?: boolean;
}

export interface WaterfallChartProps {
  data: WaterfallStep[];
  height?: number;
  suffix?: string;
  className?: string;
}

/**
 * Waterfall chart — score contribution / delta attribution.
 *
 * Shows how individual factors add up to (or subtract from) a final score.
 * Positive steps are green, negative are red, totals are neutral ink.
 */
export function WaterfallChart({
  data,
  height = 260,
  suffix = '',
  className = '',
}: WaterfallChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="clay-muted flex items-center justify-center text-xs" style={{ height }}>
        —
      </div>
    );
  }

  // Build cumulative bars.
  let running = 0;
  const bars = data.map((d) => {
    if (d.total) {
      const bar = { ...d, start: 0, end: d.value, isTotal: true };
      running = d.value;
      return bar;
    }
    const start = running;
    running += d.value;
    return { ...d, start, end: running, isTotal: false };
  });

  const allValues = bars.flatMap((b) => [b.start, b.end]);
  const min = Math.min(0, ...allValues);
  const max = Math.max(...allValues, 1);
  const span = max - min || 1;

  const padTop = 8;
  const padBottom = 22;
  const chartH = height - padTop - padBottom;
  const y = (v: number) => padTop + chartH - ((v - min) / span) * chartH;

  const n = bars.length;
  const colW = 100 / n;
  const barW = colW * 0.56;

  return (
    <div className={className}>
      <svg
        viewBox={`0 0 100 ${height}`}
        preserveAspectRatio="none"
        className="w-full"
        style={{ height }}
        role="img"
        aria-label="Waterfall chart"
      >
        {/* zero baseline */}
        <line
          x1={0}
          x2={100}
          y1={y(0)}
          y2={y(0)}
          stroke={CHART_COLORS.grid}
          strokeWidth={0.4}
        />
        {bars.map((b, i) => {
          const cx = i * colW + colW / 2;
          const top = y(Math.max(b.start, b.end));
          const bottom = y(Math.min(b.start, b.end));
          const h = Math.max(1, bottom - top);
          const color = b.isTotal
            ? CHART_COLORS.text
            : b.value >= 0
              ? CHART_COLORS.positive
              : CHART_COLORS.warning;

          return (
            <g key={`${b.label}-${i}`}>
              <rect
                x={cx - barW / 2}
                y={top}
                width={barW}
                height={h}
                rx={0.8}
                fill={color}
                fillOpacity={b.isTotal ? 0.85 : 0.75}
              />
              {/* connector to the next bar */}
              {i < n - 1 && (
                <line
                  x1={cx + barW / 2}
                  x2={(i + 1) * colW + colW / 2 - barW / 2}
                  y1={y(b.end)}
                  y2={y(b.end)}
                  stroke={CHART_COLORS.grid}
                  strokeWidth={0.4}
                  strokeDasharray="1.5 1.5"
                />
              )}
              <text
                x={cx}
                y={top - 2}
                textAnchor="middle"
                fontSize={3.2}
                fontWeight={700}
                fill="var(--clay-ink)"
              >
                {b.isTotal ? '' : b.value > 0 ? `+${b.value}` : b.value}
                {suffix}
              </text>
              <text
                x={cx}
                y={height - 8}
                textAnchor="middle"
                fontSize={2.8}
                fill="var(--clay-ink-muted)"
              >
                {b.label.length > 12 ? `${b.label.slice(0, 11)}…` : b.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
