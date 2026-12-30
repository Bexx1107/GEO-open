'use client';

import React from 'react';
import { scoreColor } from '@/lib/chart-theme';

export interface SparklinePoint {
  label: string;
  value: number;
}

interface SparklineProps {
  data: SparklinePoint[];
  height?: number;
  color?: string;
  showDots?: boolean;
  showLabels?: boolean;
  valueSuffix?: string;
}

/**
 * Minimal SVG line/area sparkline — used for trend lines, score history,
 * and any sequential metric.
 */
export function Sparkline({
  data,
  height = 48,
  color,
  showDots = true,
  showLabels = false,
  valueSuffix = '',
}: SparklineProps) {
  if (data.length === 0) return null;

  const width = 100; // viewBox units (scales responsively)
  const pad = 4;
  const min = Math.min(...data.map((d) => d.value));
  const max = Math.max(...data.map((d) => d.value));
  const range = max - min || 1;

  const x = (i: number) => pad + (i / (data.length - 1)) * (width - pad * 2);
  const y = (v: number) => height - pad - ((v - min) / range) * (height - pad * 2);

  const points = data.map((d, i) => `${x(i)},${y(d.value)}`).join(' ');
  const lineColor = color || scoreColor(data[data.length - 1].value);
  const areaPath = `M ${x(0)},${height - pad} L ${points.split(' ').join(' L ')} L ${x(data.length - 1)},${height - pad} Z`;

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="w-full"
        style={{ height }}
      >
        <defs>
          <linearGradient id={`spark-${lineColor.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={lineColor} stopOpacity={0.18} />
            <stop offset="100%" stopColor={lineColor} stopOpacity={0} />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#spark-${lineColor.replace('#', '')})`} />
        <polyline
          points={points}
          fill="none"
          stroke={lineColor}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {showDots &&
          data.map((d, i) => (
            <circle
              key={i}
              cx={x(i)}
              cy={y(d.value)}
              r={2.2}
              fill="var(--clay-surface)"
              stroke={lineColor}
              strokeWidth={1.5}
            />
          ))}
      </svg>
      {showLabels && (
        <div className="clay-muted mt-1 flex justify-between font-mono text-[9px]">
          {data.map((d, i) => (
            <span key={i} className="truncate">
              {d.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
