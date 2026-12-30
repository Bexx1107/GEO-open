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
} from 'recharts';
import {
  AXIS_PROPS,
  GRID_PROPS,
  TOOLTIP_STYLE,
  TOOLTIP_LABEL_STYLE,
  seriesColor,
} from '@/lib/chart-theme';

export interface LineSeries {
  key: string;
  label: string;
  color?: string;
  dashed?: boolean;
  strokeWidth?: number;
  dotSize?: number;
}

export interface LineChartProps {
  data: Record<string, string | number>[];
  series: LineSeries[];
  xKey: string;
  /** Fixed pixel height, or a CSS length (e.g. '100%') to fill a flex parent. */
  height?: number | string;
  domain?: [number | 'auto', number | 'auto'];
  valueSuffix?: string;
  showLegend?: boolean;
  showGrid?: boolean;
  showDots?: boolean;
}

/**
 * Recharts line chart — score-over-time trends, spend-over-time, any
 * sequential multi-series metric. Wrapped so every chart in the app shares
 * the same axis/grid/tooltip styling.
 */
export function LineChart({
  data,
  series,
  xKey,
  height = 240,
  domain = ['auto', 'auto'],
  valueSuffix = '',
  showLegend = true,
  showGrid = true,
  showDots = false,
}: LineChartProps) {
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
        <RLineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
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
          {series.map((s, i) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color || seriesColor(i)}
              strokeWidth={s.strokeWidth || (s.dashed ? 2 : 2.5)}
              strokeDasharray={s.dashed ? '5 5' : undefined}
              dot={
                showDots
                  ? {
                      r: s.dotSize || (s.dashed ? 2.5 : 3.5),
                      strokeWidth: s.dashed ? 1 : 1.5,
                      stroke: s.color || seriesColor(i),
                      fill: s.dashed ? (s.color || seriesColor(i)) : '#fff',
                    }
                  : false
              }
              activeDot={{ r: 4.5 }}
              connectNulls
            />
          ))}
        </RLineChart>
      </ResponsiveContainer>
    </div>
  );
}
