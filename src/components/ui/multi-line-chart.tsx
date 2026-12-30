'use client';

import React from 'react';
import {
  ResponsiveContainer,
  LineChart as RLineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import {
  AXIS_PROPS,
  GRID_PROPS,
  TOOLTIP_STYLE,
  TOOLTIP_LABEL_STYLE,
  engineColor,
  seriesColor,
} from '@/lib/chart-theme';

export interface MultiLineSeries {
  key: string;
  label: string;
  /** Engine id — resolves to the canonical engine color. */
  engine?: string;
  color?: string;
  dashed?: boolean;
  /** Render thicker (the subject series). */
  emphasis?: boolean;
}

export interface MultiLineChartProps {
  data: Record<string, string | number>[];
  series: MultiLineSeries[];
  xKey: string;
  height?: number | string;
  domain?: [number | 'auto', number | 'auto'];
  valueSuffix?: string;
  /** Horizontal reference line (e.g. the industry average). */
  reference?: { value: number; label?: string };
  showLegend?: boolean;
}

/**
 * Multi-series line chart tuned for engine-by-engine comparison.
 *
 * Differs from `LineChart` in that series can bind to a canonical engine
 * color, one series can be emphasized, and a reference line is supported.
 */
export function MultiLineChart({
  data,
  series,
  xKey,
  height = 260,
  domain = ['auto', 'auto'],
  valueSuffix = '',
  reference,
  showLegend = true,
}: MultiLineChartProps) {
  const [isMounted, setIsMounted] = React.useState(false);
  React.useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!data || data.length === 0) {
    return (
      <div className="clay-muted flex items-center justify-center text-xs" style={{ height }}>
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
        <RLineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
          <CartesianGrid {...GRID_PROPS} />
          <XAxis dataKey={xKey} {...AXIS_PROPS} />
          <YAxis {...AXIS_PROPS} domain={domain} width={44} />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            labelStyle={TOOLTIP_LABEL_STYLE}
            formatter={(value: number | string) => `${value}${valueSuffix}`}
          />
          {reference && (
            <ReferenceLine
              y={reference.value}
              stroke="var(--clay-border-strong)"
              strokeDasharray="4 4"
              label={{
                value: reference.label ?? '',
                position: 'insideTopRight',
                fontSize: 10,
                fill: 'var(--clay-ink-muted)',
              }}
            />
          )}
          {showLegend && series.length > 1 && (
            <Legend
              iconType="circle"
              iconSize={7}
              wrapperStyle={{ fontSize: 11, paddingTop: 6 }}
            />
          )}
          {series.map((s, i) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color || (s.engine ? engineColor(s.engine) : seriesColor(i))}
              strokeWidth={s.emphasis ? 2.75 : 1.75}
              strokeOpacity={s.emphasis ? 1 : 0.75}
              strokeDasharray={s.dashed ? '4 4' : undefined}
              dot={false}
              activeDot={{ r: 4 }}
              connectNulls
            />
          ))}
        </RLineChart>
      </ResponsiveContainer>
    </div>
  );
}
