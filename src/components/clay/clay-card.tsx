import * as React from 'react';

type ClayCardProps = React.HTMLAttributes<HTMLDivElement> & {
  /** Raised (default) or sunken surface. */
  variant?: 'raised' | 'sunken' | 'flat';
  /** Padding preset. */
  pad?: 'none' | 'sm' | 'md' | 'lg';
  /** Adds hover-lift + press squish. */
  interactive?: boolean;
  /** Renders as a semantic element. */
  as?: 'div' | 'section' | 'article' | 'aside';
};

const PAD: Record<NonNullable<ClayCardProps['pad']>, string> = {
  none: '',
  sm: 'p-3',
  md: 'p-5',
  lg: 'p-7',
};

const VARIANT: Record<NonNullable<ClayCardProps['variant']>, string> = {
  raised: 'clay-raised',
  sunken: 'clay-sunken',
  flat: 'clay-flat',
};

/**
 * The core clay surface. Raised by default; use `sunken` for wells that
 * contain charts/tables so we never stack raised-on-raised.
 */
export function ClayCard({
  variant = 'raised',
  pad = 'md',
  interactive = false,
  as: Tag = 'div',
  className = '',
  children,
  ...rest
}: ClayCardProps) {
  return (
    <Tag
      className={[
        VARIANT[variant],
        PAD[pad],
        interactive ? 'clay-pressable cursor-pointer' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </Tag>
  );
}
