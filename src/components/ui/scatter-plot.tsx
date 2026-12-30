'use client';

import React from 'react';
import {
  ResponsiveContainer,
  ScatterChart as RScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ZAxis,
  ReferenceLine,
} from 'recharts';
import {
  AXIS_PROPS,
  GRID_PROPS,
  TOOLTIP_STYLE,
  TOOLTIP_LABEL_STYLE,
  CHART_COLORS,
} from '@/lib/chart-theme';

export interface ScatterPoint {
  x: number;
  y: number;
  /** Bubble size (optional). */
  z?: number;
  /** Point label, shown in the tooltip. */
  name: string;
  /** Highlight this point as the subject (larger, accent-colored). */
  subject?: boolean;
}

export interface ScatterPlotProps {
  data: ScatterPoint[];
  xLabel?: string;
  yLabel?: string;
  height?: number | string;
  /** Draw dashed median guides at these values. */
  xMedian?: number;
  yMedian?: number;
  /** Fixed axis domain; defaults to auto with padding. */
  xDomain?: [number, number];
  yDomain?: [number, number];
}

/**
 * Bubble/scatter plot — the classic "brand vs. competitors" quadrant chart.
 * Plot visibility (x) against sentiment (y); the subject point is emphasized.
 */
export function ScatterPlot({
  data,
  xLabel,
  yLabel,
  height = 260,
  xMedian,
  yMedian,
  xDomain,
  yDomain,
}: ScatterPlotProps) {
  if (!data || data.length === 0) {
    return (
      <div className="clay-muted flex items-center justify-center text-xs" style={{ height }}>
        —
      </div>
    );
  }

  const subject = data.filter((d) => d.subject);
  const others = data.filter((d) => !d.subject);

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <RScatterChart margin={{ top: 8, right: 16, bottom: 4, left: -18 }}>
          <CartesianGrid {...GRID_PROPS} vertical />
          <XAxis
            type="number"
            dataKey="x"
            {...AXIS_PROPS}
            domain={xDomain ?? ['dataMin - 5', 'dataMax + 5']}
            name={xLabel}
          />
          <YAxis
            type="number"
            dataKey="y"
            {...AXIS_PROPS}
            width={44}
            domain={yDomain ?? ['dataMin - 5', 'dataMax + 5']}
            name={yLabel}
          />
          <ZAxis type="number" dataKey="z" range={[60, 260]} />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            labelStyle={TOOLTIP_LABEL_STYLE}
            cursor={{ strokeDasharray: '3 3', stroke: CHART_COLORS.grid }}
            formatter={(value: number, key: string) => [value, key === 'x' ? xLabel : yLabel]}
            labelFormatter={() => ''}
            content={({ payload }) => {
              const p = payload?.[0]?.payload as ScatterPoint | undefined;
              if (!p) return null;
              return (
                <div style={TOOLTIP_STYLE}>
                  <div style={{ ...TOOLTIP_LABEL_STYLE, marginBottom: 2 }}>{p.name}</div>
                  <div style={{ color: CHART_COLORS.muted, fontSize: 11 }}>
                    {xLabel}: <strong>{p.x}</strong>
                    {yLabel ? (
                      <>
                        {' · '}
                        {yLabel}: <strong>{p.y}</strong>
                      </>
                    ) : null}
                  </div>
                </div>
              );
            }}
          />
          {typeof xMedian === 'number' && (
            <ReferenceLine x={xMedian} stroke={CHART_COLORS.grid} strokeDasharray="4 4" />
          )}
          {typeof yMedian === 'number' && (
            <ReferenceLine y={yMedian} stroke={CHART_COLORS.grid} strokeDasharray="4 4" />
          )}
          <Scatter
            name="Competitors"
            data={others}
            fill={CHART_COLORS.muted}
            fillOpacity={0.45}
          />
          <Scatter
            name="Subject"
            data={subject}
            fill={CHART_COLORS.primary}
            fillOpacity={0.85}
          />
        </RScatterChart>
      </ResponsiveContainer>
    </div>
  );
}
