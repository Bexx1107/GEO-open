'use client';

import React, { useState } from 'react';
import { CompetitorAttributeBenchmark } from '@/lib/types';

interface BrandRadarChartProps {
  brandName: string;
  categoryDimensions: string[];
  brandScores: Record<string, number>;
  competitorsBenchmark: CompetitorAttributeBenchmark[];
  size?: number;
}

const PALETTE = [
  '#2563eb', // Blue for Target Brand (brand highlight)
  '#059669', // Emerald for Competitor 1
  '#d97706', // Amber for Competitor 2
  '#7c3aed', // Violet for Competitor 3
  '#0891b2', // Cyan for Competitor 4
  '#dc2626', // Crimson for Competitor 5
];

function wrapLabel(text: string, maxLen = 14): string[] {
  if (text.length <= maxLen) return [text];
  const words = text.split(' ');
  if (words.length === 1) return [text];
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if ((current + ' ' + w).length <= maxLen) {
      current += ' ' + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function BrandRadarChart({
  brandName,
  categoryDimensions,
  brandScores,
  competitorsBenchmark,
  size = 370,
}: BrandRadarChartProps) {
  // Toggle visible entities (Default: Brand + first competitor)
  const [visibleEntities, setVisibleEntities] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = { [brandName]: true };
    if (competitorsBenchmark.length > 0) {
      initial[competitorsBenchmark[0].competitorName] = true;
    }
    return initial;
  });

  const toggleEntity = (name: string) => {
    setVisibleEntities((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const n = categoryDimensions.length;
  if (n < 3) {
    return (
      <div className="flex items-center justify-center h-64 text-zinc-400 text-sm">
        Ni dovolj dimenzij za izris radar grafa (potrebne vsaj 3).
      </div>
    );
  }

  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - 68; // generous margin for perimeter labels
  const padX = 110;
  const padY = 40;
  const vbWidth = size + padX * 2;
  const vbHeight = size + padY * 2;

  const angle = (i: number) => (Math.PI * 2 * i) / n - Math.PI / 2;
  const point = (i: number, val: number) => {
    const r = (Math.max(0, Math.min(100, val)) / 100) * radius;
    return [cx + r * Math.cos(angle(i)), cy + r * Math.sin(angle(i))] as const;
  };

  const rings = [25, 50, 75, 100];

  // Entity definitions
  const entities = [
    {
      name: brandName,
      color: PALETTE[0],
      scores: brandScores,
      isTarget: true,
    },
    ...competitorsBenchmark.map((c, idx) => ({
      name: c.competitorName,
      color: c.color || PALETTE[(idx + 1) % PALETTE.length],
      scores: c.scores,
      isTarget: false,
    })),
  ];

  return (
    <div className="flex flex-col items-center w-full">
      {/* Entity Toggles (Chips) */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 mb-3">
        {entities.map((ent) => {
          const isVisible = !!visibleEntities[ent.name];
          return (
            <button
              key={ent.name}
              type="button"
              onClick={() => toggleEntity(ent.name)}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                isVisible
                  ? 'border-transparent text-white shadow-xs'
                  : 'bg-zinc-100 text-zinc-600 border-zinc-200/80 hover:bg-zinc-200/70 hover:text-zinc-900'
              }`}
              style={{
                backgroundColor: isVisible ? ent.color : undefined,
              }}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: isVisible ? '#ffffff' : ent.color }}
              />
              <span className="truncate max-w-[130px]">{ent.name}</span>
              {ent.isTarget && <span className="text-[10px] opacity-80">(Vi)</span>}
            </button>
          );
        })}
      </div>

      {/* SVG Radar Chart in Light Theme */}
      <div className="relative flex items-center justify-center w-full">
        <svg
          viewBox={`-${padX} -${padY} ${vbWidth} ${vbHeight}`}
          className="w-full max-w-[450px] h-auto drop-shadow-xs"
        >
          {/* Concentric Grid Rings */}
          {rings.map((r) => (
            <polygon
              key={r}
              points={categoryDimensions
                .map((_, i) => point(i, r).join(','))
                .join(' ')}
              fill="none"
              stroke="rgba(0, 0, 0, 0.08)"
              strokeWidth={1}
            />
          ))}

          {/* Grid Spokes */}
          {categoryDimensions.map((_, i) => {
            const [x, y] = point(i, 100);
            return (
              <line
                key={i}
                x1={cx}
                y1={cy}
                x2={x}
                y2={y}
                stroke="rgba(0, 0, 0, 0.06)"
                strokeWidth={1}
              />
            );
          })}

          {/* Dimension Value Rings text (25, 50, 75, 100) */}
          {rings.map((r) => {
            const [rx, ry] = point(0, r);
            return (
              <text
                key={r}
                x={rx + 4}
                y={ry + 3}
                fill="rgba(0, 0, 0, 0.35)"
                fontSize="9"
                fontFamily="monospace"
                fontWeight="500"
              >
                {r}%
              </text>
            );
          })}

          {/* Render Polygons for Visible Entities */}
          {entities.map((ent) => {
            if (!visibleEntities[ent.name]) return null;
            const pointsStr = categoryDimensions
              .map((dim, i) => point(i, ent.scores[dim] ?? 50).join(','))
              .join(' ');

            return (
              <g key={ent.name}>
                <polygon
                  points={pointsStr}
                  fill={ent.color}
                  fillOpacity={ent.isTarget ? 0.2 : 0.12}
                  stroke={ent.color}
                  strokeWidth={ent.isTarget ? 2.5 : 1.8}
                  strokeLinejoin="round"
                />
                {categoryDimensions.map((dim, i) => {
                  const val = ent.scores[dim] ?? 50;
                  const [px, py] = point(i, val);
                  return (
                    <circle
                      key={i}
                      cx={px}
                      cy={py}
                      r={ent.isTarget ? 4 : 3}
                      fill={ent.color}
                      stroke="#ffffff"
                      strokeWidth={1.5}
                    >
                      <title>{`${ent.name} - ${dim}: ${val}/100`}</title>
                    </circle>
                  );
                })}
              </g>
            );
          })}

          {/* Dimension Labels around perimeter (with multi-line wrapping and generous padding) */}
          {categoryDimensions.map((dim, i) => {
            const labelR = radius + 22;
            const lx = cx + labelR * Math.cos(angle(i));
            const ly = cy + labelR * Math.sin(angle(i));

            const cosA = Math.cos(angle(i));
            const anchor =
              Math.abs(cosA) < 0.25 ? 'middle' : cosA > 0 ? 'start' : 'end';

            const lines = wrapLabel(dim, 14);

            return (
              <text
                key={i}
                x={lx}
                y={ly}
                textAnchor={anchor}
                dominantBaseline="central"
                fill="#27272a"
                className="font-semibold select-none text-[11px]"
              >
                {lines.length === 1 ? (
                  lines[0]
                ) : (
                  lines.map((l, lIdx) => (
                    <tspan
                      key={lIdx}
                      x={lx}
                      dy={lIdx === 0 ? (lines.length === 2 ? '-0.5em' : '-0.9em') : '1.15em'}
                    >
                      {l}
                    </tspan>
                  ))
                )}
              </text>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
