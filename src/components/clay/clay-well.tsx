import * as React from 'react';

type ClayWellProps = React.HTMLAttributes<HTMLDivElement> & {
  /** Depth of the inset. */
  depth?: 'sm' | 'md';
  pad?: 'none' | 'sm' | 'md';
};

const PAD: Record<NonNullable<ClayWellProps['pad']>, string> = {
  none: '',
  sm: 'p-2',
  md: 'p-4',
};

/**
 * An inset container. Charts, tables and any "track" should live inside a
 * well so the raised card around it reads as a distinct plane.
 */
export function ClayWell({
  depth = 'md',
  pad = 'none',
  className = '',
  children,
  ...rest
}: ClayWellProps) {
  return (
    <div
      className={[
        depth === 'sm' ? 'clay-sunken-sm' : 'clay-sunken',
        PAD[pad],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </div>
  );
}
