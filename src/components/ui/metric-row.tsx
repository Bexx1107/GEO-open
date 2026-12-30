'use client';

import React from 'react';
import { KpiTile, KpiTileProps } from './kpi-tile';

export interface MetricRowProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Tiles to render. Each fills an equal share of the row. */
  items: KpiTileProps[];
  /** Columns at desktop width. Defaults to the item count (capped at 4). */
  columns?: 2 | 3 | 4 | 5 | 6;
  children?: React.ReactNode;
}

const COLS: Record<NonNullable<MetricRowProps['columns']>, string> = {
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
  5: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5',
  6: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6',
};

/**
 * A horizontal strip of KPI tiles that always fills its row.
 *
 * Using this instead of ad-hoc `grid-cols-3` blocks guarantees tiles stay
 * equal-width and never leave an orphan on the last row.
 */
export function MetricRow({
  items,
  columns,
  className = '',
  children,
  ...rest
}: MetricRowProps) {
  const cols = columns ?? (Math.min(Math.max(items.length, 2), 4) as 2 | 3 | 4);

  return (
    <div
      className={['grid gap-[var(--clay-gap)]', COLS[cols], className]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {items.map((item, i) => (
        <KpiTile key={i} {...item} />
      ))}
      {children}
    </div>
  );
}
