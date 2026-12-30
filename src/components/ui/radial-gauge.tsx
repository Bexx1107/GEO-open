'use client';

import React from 'react';
import { scoreColor } from '@/lib/chart-theme';

export interface RadialGaugeProps {
  /** 0–100 value. */
  value: number;
  /** Rendered in the center, under the value. */
  label?: string;
  /** Optional target marker (0–100). */
  target?: number;
  /** Diameter in px. */
  size?: number;
  /** Stroke thickness in px. */
  thickness?: number;
  /** Show the 0–100 tick ring. */
  showTicks?: boolean;
  className?: string;
}

/**
 * Radial gauge — a 270° arc with an optional target marker and tick ring.
 *
 * Replaces the flat semicircle gauge with a denser, more legible dial that
 * reads well at small sizes in a KPI row.
 */
export function RadialGauge({
  value,
  label,
  target,
  size = 160,
  thickness = 12,
  showTicks = true,
  className = '',
}: RadialGaugeProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const color = scoreColor(clamped);

  const cx = size / 2;
  const cy = size / 2;
  const r = (size - thickness) / 2 - (showTicks ? 6 : 0);

  // 270° arc, starting at 135° (bottom-left) sweeping clockwise.
  const START = 135;
  const SWEEP = 270;
  const toXY = (deg: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };
  const arcPath = (fromDeg: number, toDeg: number) => {
    const s = toXY(fromDeg);
    const e = toXY(toDeg);
    const large = toDeg - fromDeg > 180 ? 1 : 0;
    return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 1 ${e.x} ${e.y}`;
  };

  const valueDeg = START + (clamped / 100) * SWEEP;
  const targetDeg =
    typeof target === 'number' ? START + (Math.max(0, Math.min(100, target)) / 100) * SWEEP : null;

  const ticks = showTicks
    ? Array.from({ length: 11 }, (_, i) => START + (i / 10) * SWEEP)
    : [];

  return (
    <div className={['flex flex-col items-center', className].filter(Boolean).join(' ')}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
        {/* tick ring */}
        {ticks.map((deg, i) => {
          const outer = toXY(deg);
          const innerR = r + 4;
          const rad = ((deg - 90) * Math.PI) / 180;
          const inner = {
            x: cx + innerR * Math.cos(rad),
            y: cy + innerR * Math.sin(rad),
          };
          const major = i % 5 === 0;
          return (
            <line
              key={deg}
              x1={inner.x}
              y1={inner.y}
              x2={outer.x}
              y2={outer.y}
              stroke="var(--clay-border-strong)"
              strokeWidth={major ? 1.5 : 1}
              strokeLinecap="round"
            />
          );
        })}

        {/* track */}
        <path
          d={arcPath(START, START + SWEEP)}
          fill="none"
          stroke="var(--clay-sunken-deep)"
          strokeWidth={thickness}
          strokeLinecap="round"
        />
        {/* value arc */}
        <path
          d={arcPath(START, valueDeg)}
          fill="none"
          stroke={color}
          strokeWidth={thickness}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.6s ease' }}
        />
        {/* target marker */}
        {targetDeg !== null && (
          <line
            x1={toXY(targetDeg).x}
            y1={toXY(targetDeg).y}
            x2={cx + (r - thickness / 2 - 2) * Math.cos(((targetDeg - 90) * Math.PI) / 180)}
            y2={cy + (r - thickness / 2 - 2) * Math.sin(((targetDeg - 90) * Math.PI) / 180)}
            stroke="var(--clay-ink)"
            strokeWidth={2}
            strokeLinecap="round"
            opacity={0.65}
          />
        )}

        {/* readout */}
        <text
          x={cx}
          y={cy + 4}
          textAnchor="middle"
          fontSize={size * 0.26}
          fontWeight={800}
          fill="var(--clay-ink)"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {Math.round(clamped)}
        </text>
        {label && (
          <text
            x={cx}
            y={cy + size * 0.2}
            textAnchor="middle"
            fontSize={size * 0.075}
            fill="var(--clay-ink-muted)"
          >
            {label}
          </text>
        )}
      </svg>
    </div>
  );
}
