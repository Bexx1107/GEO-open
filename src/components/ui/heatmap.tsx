'use client';

import React from 'react';
import { heatColor, CHART_COLORS } from '@/lib/chart-theme';

export interface HeatmapCell {
  /** Row key (e.g. engine id). */
  row: string;
  /** Column key (e.g. category key). */
  col: string;
  /** 0–100 intensity. */
  value: number;
  /** Optional tooltip text; falls back to `row · col: value`. */
  hint?: string;
}

export interface HeatmapProps {
  rows: { key: string; label: string }[];
  cols: { key: string; label: string }[];
  cells: HeatmapCell[];
  /** Base color for the intensity ramp. */
  baseColor?: string;
  /** Value shown when a cell is missing. */
  emptyLabel?: string;
  /** Cell size in px. */
  cellSize?: number;
  valueSuffix?: string;
}

/**
 * Pure-CSS heatmap grid — engine × category coverage, bot-probe matrices,
 * any two-dimensional 0–100 comparison. No SVG, no deps.
 */
export function Heatmap({
  rows,
  cols,
  cells,
  baseColor = CHART_COLORS.primary,
  emptyLabel = '—',
  cellSize = 34,
  valueSuffix = '',
}: HeatmapProps) {
  const lookup = new Map<string, HeatmapCell>();
  cells.forEach((c) => lookup.set(`${c.row}::${c.col}`, c));

  if (rows.length === 0 || cols.length === 0) {
    return <div className="clay-muted py-6 text-center text-xs">—</div>;
  }

  return (
    <div className="no-scrollbar overflow-x-auto">
      <table className="border-separate border-spacing-1">
        <thead>
          <tr>
            <th className="sticky left-0 z-10 bg-[var(--clay-surface)]" />
            {cols.map((c) => (
              <th
                key={c.key}
                className="clay-muted px-0.5 pb-1 text-[10px] font-semibold align-bottom"
                style={{ minWidth: cellSize }}
              >
                <div className="mx-auto max-w-[64px] truncate" title={c.label}>
                  {c.label}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <th
                className="clay-muted sticky left-0 z-10 whitespace-nowrap bg-[var(--clay-surface)] pr-2 text-right text-[11px] font-semibold"
                scope="row"
              >
                {r.label}
              </th>
              {cols.map((c) => {
                const cell = lookup.get(`${r.key}::${c.key}`);
                const hasValue = cell != null && Number.isFinite(cell.value);
                return (
                  <td key={c.key} className="p-0">
                    <div
                      className="flex items-center justify-center rounded-[var(--clay-radius-xs)] font-mono text-[10px] font-bold transition-transform hover:scale-105"
                      style={{
                        width: cellSize,
                        height: cellSize,
                        backgroundColor: hasValue
                          ? heatColor(cell!.value, baseColor)
                          : 'rgba(16,24,40,0.06)',
                        color: hasValue && cell!.value > 55 ? '#fff' : 'var(--clay-ink-soft)',
                      }}
                      title={
                        cell?.hint ??
                        (hasValue ? `${r.label} · ${c.label}: ${cell!.value}${valueSuffix}` : emptyLabel)
                      }
                    >
                      {hasValue ? Math.round(cell!.value) : emptyLabel}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
