'use client';

import React from 'react';
import {
  ResponsiveContainer,
  BarChart as RBarChart,
  Bar,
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
} from '@/lib/chart-theme';

export interface StackedBarSeries {
  key: string;
  label: string;
  color?: string;
}

export interface StackedBarProps {
  data: Record<string, string | number>[];
  series: StackedBarSeries[];
  xKey: string;
  height?: number;
  valueSuffix?: string;
  showLegend?: boolean;
  showGrid?: boolean;
  /** Render bars horizontally (categories on Y axis). */
  horizontal?: boolean;
  /** Stack the series (default true). Set false for grouped bars. */
  stacked?: boolean;
}

/**
 * Recharts bar chart — engine contribution, sentiment split, spend by engine,
 * position distribution. Stacked by default, grouped when `stacked={false}`.
 */
export function StackedBar({
  data,
  series,
  xKey,
  height = 240,
  valueSuffix = '',
  showLegend = true,
  showGrid = true,
  horizontal = false,
  stacked = true,
}: StackedBarProps) {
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

  const stackId = stacked ? 'stack' : undefined;

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <RBarChart
          data={data}
          layout={horizontal ? 'vertical' : 'horizontal'}
          margin={{ top: 8, right: 16, bottom: 4, left: horizontal ? 12 : -18 }}
        >
          {showGrid && <CartesianGrid {...GRID_PROPS} vertical={horizontal} horizontal={!horizontal} />}
          {horizontal ? (
            <XAxis type="number" {...AXIS_PROPS} />
          ) : (
            <XAxis dataKey={xKey} {...AXIS_PROPS} />
          )}
          {horizontal ? (
            <YAxis type="category" dataKey={xKey} {...AXIS_PROPS} width={120} />
          ) : (
            <YAxis {...AXIS_PROPS} width={44} />
          )}
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            labelStyle={TOOLTIP_LABEL_STYLE}
            formatter={(value: number | string) => `${value}${valueSuffix}`}
            cursor={{ fill: 'rgba(120,130,150,0.10)' }}
          />
          {showLegend && series.length > 1 && (
            <Legend
              iconType="circle"
              iconSize={7}
              wrapperStyle={{ fontSize: 11, paddingTop: 6, color: 'var(--clay-ink-soft)' }}
            />
          )}
          {series.map((s, i) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.label}
              stackId={stackId}
              fill={s.color || seriesColor(i)}
              radius={stacked ? 0 : [3, 3, 0, 0]}
              maxBarSize={horizontal ? 18 : 42}
            />
          ))}
        </RBarChart>
      </ResponsiveContainer>
    </div>
  );
}
