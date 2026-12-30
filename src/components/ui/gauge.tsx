'use client';

import React from 'react';
import { scoreColor } from '@/lib/chart-theme';

interface GaugeProps {
  value: number; // 0–100
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
  color?: string;
}

/**
 * Minimal circular gauge — used for the headline GEO score and any single
 * 0–100 metric that deserves a radial readout.
 */
export function Gauge({
  value,
  size = 120,
  strokeWidth = 8,
  label,
  sublabel,
  color,
}: GaugeProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, value));
  const offset = circumference - (clamped / 100) * circumference;
  const stroke = color || scoreColor(clamped);

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(16,24,40,0.08)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-1000 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="clay-title num-mono text-2xl font-black leading-none tracking-tight">
          {Math.round(clamped)}
        </span>
        {label && <span className="clay-muted mt-0.5 text-[9px] font-semibold">{label}</span>}
        {sublabel && <span className="clay-muted text-[8px]">{sublabel}</span>}
      </div>
    </div>
  );
}
