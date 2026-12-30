'use client';

import React from 'react';

/** Column span on the 12-column desktop grid. */
export type GridSpan = 3 | 4 | 6 | 8 | 9 | 12;

export interface DashboardGridProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

/**
 * The shared 12-column dashboard grid.
 *
 * Collapses to 6 columns at ≤1024px and 1 column at ≤640px. Gutters come
 * from `--clay-gap` so every dashboard shares one vertical rhythm.
 *
 * Children should carry a `clay-span-*` class (or use `<GridCell span={n}>`).
 */
export function DashboardGrid({ className = '', children, ...rest }: DashboardGridProps) {
  return (
    <div className={['clay-grid', className].filter(Boolean).join(' ')} {...rest}>
      {children}
    </div>
  );
}

export interface GridCellProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Columns to span on the 12-col desktop grid. */
  span?: GridSpan;
  /** Stretch to the row height so siblings align. */
  fill?: boolean;
  children: React.ReactNode;
}

/**
 * A single cell in the `DashboardGrid`. Prefer this over raw `clay-span-*`
 * classes so spans stay type-checked.
 */
export function GridCell({
  span = 12,
  fill = false,
  className = '',
  children,
  ...rest
}: GridCellProps) {
  return (
    <div
      className={[`clay-span-${span}`, fill ? 'flex' : '', className]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </div>
  );
}
