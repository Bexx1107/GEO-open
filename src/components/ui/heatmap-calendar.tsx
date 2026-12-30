'use client';

import React from 'react';
import { CHART_COLORS, hexToRgba } from '@/lib/chart-theme';

export interface CalendarDay {
  /** ISO date (YYYY-MM-DD). */
  date: string;
  value: number;
}

export interface HeatmapCalendarProps {
  data: CalendarDay[];
  /** Number of weeks to render (default 26 ≈ 6 months). */
  weeks?: number;
  /** Value at which the cell reaches full intensity. */
  max?: number;
  className?: string;
}

const DAY_MS = 86_400_000;

/**
 * GitHub-style activity calendar — scan volume over time.
 *
 * Renders a fixed number of weeks ending today, so the grid never reflows
 * as data arrives. Empty days render as faint tracks.
 */
export function HeatmapCalendar({
  data,
  weeks = 26,
  max,
  className = '',
}: HeatmapCalendarProps) {
  const byDate = new Map(data.map((d) => [d.date, d.value]));
  const peak = max ?? Math.max(1, ...data.map((d) => d.value));

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  // Align the grid so the last column ends on today's weekday.
  const end = new Date(today);
  const start = new Date(end.getTime() - (weeks * 7 - 1) * DAY_MS);
  // Back up to the start of that week (Monday).
  const startDow = (start.getDay() + 6) % 7;
  start.setTime(start.getTime() - startDow * DAY_MS);

  const cells: { date: string; value: number; col: number; row: number }[] = [];
  for (let t = start.getTime(); t <= end.getTime(); t += DAY_MS) {
    const d = new Date(t);
    const iso = d.toISOString().slice(0, 10);
    const daysSinceStart = Math.round((t - start.getTime()) / DAY_MS);
    cells.push({
      date: iso,
      value: byDate.get(iso) ?? 0,
      col: Math.floor(daysSinceStart / 7),
      row: daysSinceStart % 7,
    });
  }

  const cols = Math.max(...cells.map((c) => c.col)) + 1;
  const cell = 10;
  const gap = 2.5;

  return (
    <div className={className}>
      <svg
        viewBox={`0 0 ${cols * (cell + gap)} ${7 * (cell + gap)}`}
        className="w-full"
        style={{ maxHeight: 120 }}
        role="img"
        aria-label="Activity calendar"
      >
        {cells.map((c) => {
          const intensity = c.value > 0 ? 0.15 + (c.value / peak) * 0.85 : 0;
          return (
            <rect
              key={c.date}
              x={c.col * (cell + gap)}
              y={c.row * (cell + gap)}
              width={cell}
              height={cell}
              rx={2}
              fill={
                c.value > 0
                  ? hexToRgba(CHART_COLORS.primary, intensity)
                  : 'var(--clay-sunken)'
              }
            >
              <title>
                {c.date}: {c.value}
              </title>
            </rect>
          );
        })}
      </svg>
      <div className="clay-muted mt-2 flex items-center justify-end gap-1.5 text-[10px]">
        <span>Manj</span>
        {[0.15, 0.4, 0.65, 0.9].map((a) => (
          <span
            key={a}
            className="h-2.5 w-2.5 rounded-[2px]"
            style={{ backgroundColor: hexToRgba(CHART_COLORS.primary, a) }}
          />
        ))}
        <span>Več</span>
      </div>
    </div>
  );
}
