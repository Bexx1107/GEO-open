'use client';

import React from 'react';
import {
  ResponsiveContainer,
  AreaChart as RAreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  AXIS_PROPS,
  GRID_PROPS,
  TOOLTIP_STYLE,
  TOOLTIP_LABEL_STYLE,
  seriesColor,
  hexToRgba,
} from '@/lib/chart-theme';

export interface AreaSeries {
  key: string;
  label: string;
  color?: string;
  stacked?: boolean;
}

export interface AreaChartProps {
  data: Record<string, string | number>[];
  series: AreaSeries[];
  xKey: string;
  height?: number;
  domain?: [number | 'auto', number | 'auto'];
  valueSuffix?: string;
  showLegend?: boolean;
  showGrid?: boolean;
  stacked?: boolean;
}

/**
 * Recharts area chart — cumulative trends (spend, token usage, audit volume).
 * Supports stacked mode for part-to-whole-over-time.
 */
export function AreaChart({
  data,
  series,
  xKey,
  height = 240,
  domain = ['auto', 'auto'],
  valueSuffix = '',
  showLegend = true,
  showGrid = true,
  stacked = false,
}: AreaChartProps) {
  const [isMounted, setIsMounted] = React.useState(false);
  React.useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!data || data.length === 0) {
    return (
      <div
        className="clay-muted flex items-center justify-center text-xs"
        style={{ height }}
      >
        —
      </div>
    );
  }

  if (!isMounted) {
    return <div style={{ width: '100%', height }} />;
  }

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <RAreaChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
          {showGrid && <CartesianGrid {...GRID_PROPS} />}
          <XAxis dataKey={xKey} {...AXIS_PROPS} />
          <YAxis {...AXIS_PROPS} domain={domain} width={44} />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            labelStyle={TOOLTIP_LABEL_STYLE}
            formatter={(value: number | string) => `${value}${valueSuffix}`}
          />
          {showLegend && series.length > 1 && (
            <Legend
              iconType="circle"
              iconSize={7}
              wrapperStyle={{ fontSize: 11, paddingTop: 6 }}
            />
          )}
          {series.map((s, i) => {
            const color = s.color || seriesColor(i);
            return (
              <Area
                key={s.key}
                type="monotone"
                dataKey={s.key}
                name={s.label}
                stackId={stacked || s.stacked ? 'stack' : undefined}
                stroke={color}
                strokeWidth={2}
                fill={hexToRgba(color, 0.18)}
                connectNulls
              />
            );
          })}
        </RAreaChart>
      </ResponsiveContainer>
    </div>
  );
}
