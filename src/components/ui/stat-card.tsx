'use client';

import React from 'react';
import { StatHelpTooltip, StatHelpContent } from './stat-help-tooltip';

interface StatCardProps {
  label: string;
  value: string | number;
  sub?: string;
  icon?: React.ReactNode;
  accent?: string; // tailwind text color class for the value
  trend?: 'up' | 'down' | 'flat';
  trendLabel?: string;
  help?: StatHelpContent;
}

/**
 * Compact KPI stat card — used in dashboard header rows and metric grids.
 */
export function StatCard({ label, value, sub, icon, accent, trend, trendLabel, help }: StatCardProps) {
  const trendColor =
    trend === 'up'
      ? 'text-[#2f8a72]'
      : trend === 'down'
        ? 'text-[#b05a64]'
        : 'text-[var(--clay-ink-muted)]';
  const trendArrow = trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→';

  return (
    <div className="clay-raised p-3.5">
      <div className="mb-1.5 flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="clay-muted truncate text-[11px] font-medium">{label}</span>
          {help && <StatHelpTooltip content={help} />}
        </div>
        {icon && <span className="shrink-0 text-[var(--clay-ink-muted)]">{icon}</span>}
      </div>
      <div className="flex items-baseline gap-2">
        <span className={`clay-title num-mono text-2xl font-black tracking-tight ${accent || ''}`}>
          {value}
        </span>
        {trend && (
          <span className={`text-[11px] font-semibold ${trendColor}`}>
            {trendArrow}
            {trendLabel ? ` ${trendLabel}` : ''}
          </span>
        )}
      </div>
      {sub && <p className="clay-muted mt-0.5 text-[10px] leading-snug">{sub}</p>}
    </div>
  );
}
