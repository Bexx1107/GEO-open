'use client';

import React from 'react';
import { scoreColor } from '@/lib/chart-theme';

export interface BarDatum {
  label: string;
  value: number; // 0–100
  color?: string;
  secondary?: number; // optional benchmark/secondary bar
  hint?: string;
}

interface HorizontalBarChartProps {
  data: BarDatum[];
  max?: number;
  showValue?: boolean;
  valueSuffix?: string;
  height?: number; // px per row
  benchmarkLabel?: string;
}

/**
 * Minimal horizontal bar chart — used for category scores, competitor shares,
 * engine coverage, and any 0–100 metric comparison.
 */
export function HorizontalBarChart({
  data,
  max = 100,
  showValue = true,
  valueSuffix = '',
  height = 26,
  benchmarkLabel,
}: HorizontalBarChartProps) {
  return (
    <div className="space-y-2.5">
      {data.map((d, i) => {
        const color = d.color || scoreColor(d.value);
        const pct = Math.max(0, Math.min(100, (d.value / max) * 100));
        const secondaryPct = d.secondary != null ? Math.max(0, Math.min(100, (d.secondary / max) * 100)) : null;
        return (
          <div key={i} className="group" title={d.hint}>
            <div className="mb-1 flex items-center justify-between gap-2 min-w-0">
              <span className="clay-muted truncate text-[11px] font-medium min-w-0" title={d.label}>{d.label}</span>
              {showValue && (
                <span className="clay-title shrink-0 font-mono text-[11px] font-bold ml-auto pl-1">
                  {Math.round(d.value)}
                  {valueSuffix}
                </span>
              )}
            </div>
            <div
              className="clay-sunken-sm relative w-full overflow-hidden rounded-full"
              style={{ height, borderRadius: 9999 }}
            >
              {/* benchmark marker */}
              {secondaryPct != null && (
                <div
                  className="absolute bottom-0 top-0 z-10 w-0.5 bg-[var(--clay-ink-muted)] opacity-70"
                  style={{ left: `${secondaryPct}%` }}
                  title={benchmarkLabel ? `${benchmarkLabel}: ${Math.round(d.secondary!)}` : undefined}
                />
              )}
              <div
                className="h-full transition-all duration-700 ease-out"
                style={{
                  width: `${pct}%`,
                  backgroundColor: color,
                  borderRadius: pct >= 99 ? 9999 : '0 9999px 9999px 0',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
