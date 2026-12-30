'use client';

import React from 'react';
import { CHART_PALETTE, hexToRgba } from '@/lib/chart-theme';

export interface TreemapItem {
  label: string;
  value: number;
  /** Optional explicit color; otherwise assigned from the palette. */
  color?: string;
}

export interface TreemapProps {
  data: TreemapItem[];
  /** Pixel height of the treemap area. */
  height?: number;
  /** Value suffix in labels (e.g. '%'). */
  suffix?: string;
  className?: string;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Squarified treemap — share-of-voice by category.
 *
 * Implemented with a simple slice-and-dice layout (no dependency): items are
 * sorted descending and packed into alternating rows/columns, which reads
 * cleanly for the 5–12 category counts this app produces.
 */
export function Treemap({
  data,
  height = 240,
  suffix = '',
  className = '',
}: TreemapProps) {
  if (!data || data.length === 0) {
    return (
      <div className="clay-muted flex items-center justify-center text-xs" style={{ height }}>
        —
      </div>
    );
  }

  const sorted = [...data].sort((a, b) => b.value - a.value);
  const total = sorted.reduce((s, d) => s + d.value, 0) || 1;

  // Slice-and-dice: alternate horizontal / vertical splits by weight.
  const rects: (Rect & { item: TreemapItem; index: number })[] = [];
  const layout = (items: TreemapItem[], rect: Rect, horizontal: boolean, offset: number) => {
    if (items.length === 0) return;
    if (items.length === 1) {
      rects.push({ ...rect, item: items[0], index: offset });
      return;
    }
    const sum = items.reduce((s, d) => s + d.value, 0) || 1;
    // Split off the first item, sized by its share.
    const share = items[0].value / sum;
    const [head, tail] = [items[0], items.slice(1)];

    if (horizontal) {
      const w = rect.w * share;
      rects.push({ x: rect.x, y: rect.y, w, h: rect.h, item: head, index: offset });
      layout(tail, { x: rect.x + w, y: rect.y, w: rect.w - w, h: rect.h }, !horizontal, offset + 1);
    } else {
      const h = rect.h * share;
      rects.push({ x: rect.x, y: rect.y, w: rect.w, h, item: head, index: offset });
      layout(tail, { x: rect.x, y: rect.y + h, w: rect.w, h: rect.h - h }, !horizontal, offset + 1);
    }
  };

  layout(sorted, { x: 0, y: 0, w: 100, h: 100 }, true, 0);

  return (
    <div className={className}>
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="w-full"
        style={{ height }}
        role="img"
        aria-label="Share of voice treemap"
      >
        {rects.map((r, i) => {
          const color = r.item.color || CHART_PALETTE[r.index % CHART_PALETTE.length];
          const pct = (r.item.value / total) * 100;
          const showLabel = r.w > 14 && r.h > 12;
          return (
            <g key={r.item.label}>
              <rect
                x={r.x + 0.4}
                y={r.y + 0.4}
                width={Math.max(0, r.w - 0.8)}
                height={Math.max(0, r.h - 0.8)}
                rx={1.2}
                fill={hexToRgba(color, 0.16)}
                stroke={hexToRgba(color, 0.5)}
                strokeWidth={0.4}
              />
              {showLabel && (
                <>
                  <text
                    x={r.x + r.w / 2}
                    y={r.y + r.h / 2 - 1.5}
                    textAnchor="middle"
                    fontSize={3.4}
                    fontWeight={700}
                    fill="var(--clay-ink)"
                  >
                    {r.item.label.length > 16
                      ? `${r.item.label.slice(0, 15)}…`
                      : r.item.label}
                  </text>
                  <text
                    x={r.x + r.w / 2}
                    y={r.y + r.h / 2 + 3}
                    textAnchor="middle"
                    fontSize={3}
                    fill="var(--clay-ink-muted)"
                  >
                    {pct.toFixed(1)}
                    {suffix}
                  </text>
                </>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
