'use client';

import React from 'react';
import { scoreColor } from '@/lib/chart-theme';

export interface RadarAxis {
  label: string;
  value: number; // 0–100
  benchmark?: number;
}

interface RadarChartProps {
  axes: RadarAxis[];
  size?: number;
  color?: string;
  benchmarkColor?: string;
  showBenchmark?: boolean;
  showLegend?: boolean;
}

/**
 * Minimal SVG radar/spider chart — used for the 16 GEO category scores.
 * Renders score polygon + optional benchmark polygon.
 *
 * For dense charts (many axes) the vertices are numbered and a legend is
 * rendered below, keeping the chart itself readable instead of cramming
 * long labels around the circle.
 */
export function RadarChart({
  axes,
  size = 320,
  color,
  benchmarkColor = 'rgba(16,24,40,0.35)',
  showBenchmark = true,
  showLegend = false,
}: RadarChartProps) {
  const n = axes.length;
  if (n < 3) return null;

  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - 24; // leave room for vertex numbers
  const stroke = color || '#0a84ff';

  const angle = (i: number) => (Math.PI * 2 * i) / n - Math.PI / 2;
  const point = (i: number, v: number) => {
    const r = (Math.max(0, Math.min(100, v)) / 100) * radius;
    return [cx + r * Math.cos(angle(i)), cy + r * Math.sin(angle(i))] as const;
  };

  const scorePoints = axes.map((a, i) => point(i, a.value).join(',')).join(' ');
  const benchPoints = axes.map((a, i) => point(i, a.benchmark ?? 0).join(',')).join(' ');

  // grid rings (25/50/75/100)
  const rings = [25, 50, 75, 100];

  return (
    <div className="w-full flex flex-col items-center gap-4">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {/* rings */}
        {rings.map((r) => (
          <polygon
            key={r}
            points={axes.map((_, i) => point(i, r).join(',')).join(' ')}
            fill="none"
            stroke="rgba(16,24,40,0.08)"
            strokeWidth={1}
          />
        ))}
        {/* spokes */}
        {axes.map((_, i) => {
          const [x, y] = point(i, 100);
          return (
            <line
              key={i}
              x1={cx}
              y1={cy}
              x2={x}
              y2={y}
              stroke="rgba(16,24,40,0.07)"
              strokeWidth={1}
            />
          );
        })}

        {/* benchmark polygon */}
        {showBenchmark && (
          <polygon
            points={benchPoints}
            fill={benchmarkColor}
            fillOpacity={0.12}
            stroke={benchmarkColor}
            strokeWidth={1.5}
            strokeDasharray="3 3"
          />
        )}

        {/* score polygon */}
        <polygon
          points={scorePoints}
          fill={stroke}
          fillOpacity={0.16}
          stroke={stroke}
          strokeWidth={2}
          strokeLinejoin="round"
        />

        {/* score dots */}
        {axes.map((a, i) => {
          const [x, y] = point(i, a.value);
          return (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={3}
              fill={stroke}
              stroke="var(--clay-surface)"
              strokeWidth={1.5}
            />
          );
        })}

        {/* vertex labels: numbered when legend shown, otherwise full label */}
        {axes.map((a, i) => {
          const [x, y] = point(i, 100);
          const labelR = radius + 14;
          const lx = cx + labelR * Math.cos(angle(i));
          const ly = cy + labelR * Math.sin(angle(i));
          const anchor =
            Math.abs(Math.cos(angle(i))) < 0.3
              ? 'middle'
              : Math.cos(angle(i)) > 0
              ? 'start'
              : 'end';

          if (showLegend) {
            return (
              <g key={i}>
                <circle
                  cx={lx}
                  cy={ly}
                  r={8}
                  fill="var(--clay-surface)"
                  stroke="rgba(16,24,40,0.18)"
                  strokeWidth={1}
                />
                <text
                  x={lx}
                  y={ly}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="fill-[var(--clay-ink-muted)]"
                  style={{ fontSize: 8, fontWeight: 700 }}
                >
                  {i + 1}
                </text>
              </g>
            );
          }

          return (
            <text
              key={i}
              x={lx}
              y={ly}
              textAnchor={anchor}
              dominantBaseline="middle"
              className="fill-[var(--clay-ink-muted)]"
              style={{ fontSize: 8.5, fontWeight: 600 }}
            >
              {a.label}
            </text>
          );
        })}
      </svg>

      {showLegend && (
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 min-w-0">
          {axes.map((a, i) => (
            <div key={i} className="flex items-center gap-2 text-[11px] leading-tight min-w-0" title={`${a.label}: ${Math.round(a.value)}/100`}>
              <span className="shrink-0 w-4 h-4 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center text-[9px] font-bold text-zinc-600">
                {i + 1}
              </span>
              <span className="text-zinc-600 truncate min-w-0">{a.label}</span>
              <span className="ml-auto shrink-0 font-mono font-semibold text-zinc-900 pl-1">
                {Math.round(a.value)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
