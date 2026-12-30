'use client';

import React from 'react';
import { Sparkline, SparklinePoint } from './sparkline';
import { StatHelpTooltip, StatHelpContent } from './stat-help-tooltip';

export interface KpiTileProps {
  label: string;
  value: string | number;
  /** Small unit/suffix rendered next to the value (e.g. "/100", "%"). */
  unit?: string;
  /** Secondary line under the value. */
  sub?: string;
  icon?: React.ReactNode;
  /** Tailwind text color class for the value. */
  accent?: string;
  /** Optional non-technical help explanation tooltip in plain Slovenian */
  help?: StatHelpContent;
  /** Delta vs. previous period. Positive = good by default. */
  delta?: number;
  deltaSuffix?: string;
  /** Set true when a *lower* delta is better (e.g. cost). */
  invertDelta?: boolean;
  /** Optional trend sparkline. */
  trend?: SparklinePoint[];
  trendColor?: string;
  /** Optional target marker (0–100) rendered as a thin bar. */
  target?: number;
  /** Optional 0–100 progress bar under the value. */
  progress?: number;
  progressColor?: string;
  onClick?: () => void;
}

/**
 * Dense KPI tile — the atom of the dashboard. Value + delta + optional
 * sparkline / progress / target marker. Replaces ad-hoc stat blocks.
 */
export function KpiTile({
  label,
  value,
  unit,
  sub,
  icon,
  accent = 'text-[var(--clay-ink)]',
  help,
  delta,
  deltaSuffix = '',
  invertDelta = false,
  trend,
  trendColor,
  target,
  progress,
  progressColor,
  onClick,
}: KpiTileProps) {
  const hasDelta = typeof delta === 'number' && Number.isFinite(delta);
  const deltaGood = hasDelta ? (invertDelta ? delta! < 0 : delta! > 0) : false;
  const deltaFlat = hasDelta ? delta === 0 : false;
  const deltaColor = deltaFlat
    ? 'text-[var(--clay-ink-muted)]'
    : deltaGood
      ? 'text-[#2f8a72]'
      : 'text-[#b05a64]';
  const deltaArrow = deltaFlat ? '→' : (delta ?? 0) > 0 ? '↑' : '↓';

  const Wrapper: any = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`clay-raised w-full p-3.5 text-left ${
        onClick ? 'clay-pressable cursor-pointer' : ''
      }`}
    >
      <div className="mb-1.5 flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="clay-muted truncate text-[11px] font-semibold uppercase tracking-wide">
            {label}
          </span>
          {help && <StatHelpTooltip content={help} />}
        </div>
        {icon && <span className="shrink-0 text-[var(--clay-ink-muted)]">{icon}</span>}
      </div>

      <div className="flex items-baseline gap-1.5">
        <span className={`clay-title text-2xl font-bold leading-none tabular-nums ${accent}`}>{value}</span>
        {unit && <span className="clay-muted text-xs font-medium">{unit}</span>}
        {hasDelta && (
          <span className={`ml-auto text-[11px] font-bold tabular-nums ${deltaColor}`}>
            {deltaArrow}
            {Math.abs(delta!)}
            {deltaSuffix}
          </span>
        )}
      </div>

      {sub && <div className="clay-muted mt-1 truncate text-[11px]">{sub}</div>}

      {typeof progress === 'number' && (
        <div
          className="clay-sunken-sm relative mt-2 h-1.5 overflow-hidden rounded-full"
          style={{ borderRadius: 9999 }}
        >
          <div
            className="h-full transition-all"
            style={{
              width: `${Math.max(0, Math.min(100, progress))}%`,
              backgroundColor: progressColor || '#2563eb',
              borderRadius: progress >= 99 ? 9999 : '0 9999px 9999px 0',
            }}
          />
          {typeof target === 'number' && (
            <div
              className="absolute top-0 h-full w-0.5"
              style={{
                left: `${Math.max(0, Math.min(100, target))}%`,
                background: 'var(--clay-ink)',
                opacity: 0.55,
              }}
              title={`Target: ${target}`}
            />
          )}
        </div>
      )}

      {trend && trend.length > 1 && (
        <div className="mt-2 -mb-1">
          <Sparkline data={trend} height={28} color={trendColor} showDots={false} />
        </div>
      )}
    </Wrapper>
  );
}
