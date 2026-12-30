'use client';

import React from 'react';

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  segments: DonutSegment[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerValue?: string;
  centerSub?: string;
}

/**
 * Minimal SVG donut chart — used for sentiment split, engine coverage,
 * citation source categories, and any part-to-whole breakdown.
 */
export function DonutChart({
  segments,
  size = 140,
  thickness = 16,
  centerLabel,
  centerValue,
  centerSub,
}: DonutChartProps) {
  const total = segments.reduce((s, seg) => s + seg.value, 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex items-center gap-4">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(16,24,40,0.08)"
            strokeWidth={thickness}
          />
          {total > 0 &&
            segments.map((seg, i) => {
              const frac = seg.value / total;
              const dash = frac * circumference;
              const el = (
                <circle
                  key={i}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={thickness}
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={-offset}
                  strokeLinecap="butt"
                />
              );
              offset += dash;
              return el;
            })}
        </svg>
        {(centerValue || centerLabel) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            {centerValue && (
              <span className="clay-title num-mono text-xl font-black tracking-tight">
                {centerValue}
              </span>
            )}
            {centerLabel && (
              <span className="clay-muted text-[10px] font-semibold">{centerLabel}</span>
            )}
            {centerSub && (
              <span className="clay-muted text-[9px]">{centerSub}</span>
            )}
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="space-y-2 min-w-0 flex-1">
        {segments.map((seg, i) => {
          const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
          return (
            <div key={i} className="flex items-baseline gap-2 text-[11px] leading-snug">
              <span
                className="w-2 h-2 rounded-full shrink-0 translate-y-[0.5px]"
                style={{ backgroundColor: seg.color }}
              />
              <span className="clay-body flex-1 break-words">{seg.label}</span>
              <span className="clay-title shrink-0 font-mono font-semibold tabular-nums">
                {seg.value}
                <span className="clay-muted font-normal"> ({pct}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
