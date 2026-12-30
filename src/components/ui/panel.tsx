'use client';

import React from 'react';

export interface PanelProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Panel heading. Omit for a bare surface. */
  title?: string;
  /** Secondary line under the title. */
  subtitle?: string;
  /** Small icon rendered in a raised chip before the title. */
  icon?: React.ReactNode;
  /** Right-aligned controls (buttons, selects, toggles). */
  action?: React.ReactNode;
  /** Right-aligned meta text, rendered before `action`. */
  meta?: React.ReactNode;
  /**
   * `raised` (default) — a top-level card.
   * `sunken` — an inset well; use when the panel contains a chart or table
   * so we never stack raised-on-raised.
   * `flat` — minimal chrome, for nested groupings.
   */
  variant?: 'raised' | 'sunken' | 'flat';
  /** `md` (default) = 20px, `sm` = 14px, `none` = no padding. */
  pad?: 'none' | 'sm' | 'md';
  /** Removes the header's bottom border for a seamless look. */
  seamless?: boolean;
  /** Stretch to fill the grid cell height (for equal-height rows). */
  fill?: boolean;
  children?: React.ReactNode;
}

const VARIANT: Record<NonNullable<PanelProps['variant']>, string> = {
  raised: 'clay-raised',
  sunken: 'clay-sunken',
  flat: 'clay-flat',
};

const PAD: Record<NonNullable<PanelProps['pad']>, string> = {
  none: '',
  sm: 'p-[var(--clay-pad-card-sm)]',
  md: 'p-[var(--clay-pad-card)]',
};

/**
 * The canonical dashboard panel: an optional header (title / subtitle /
 * meta / action) above a body, on a clay surface.
 *
 * Every dashboard should compose from `Panel` rather than hand-rolling
 * `clay-raised p-5` blocks — that is what keeps the grid rhythm consistent.
 */
export function Panel({
  title,
  subtitle,
  icon,
  action,
  meta,
  variant = 'raised',
  pad = 'md',
  seamless = false,
  fill = false,
  className = '',
  children,
  ...rest
}: PanelProps) {
  const hasHeader = Boolean(title || subtitle || action || meta || icon);

  return (
    <div
      className={[
        VARIANT[variant],
        PAD[pad],
        fill ? 'flex h-full flex-col' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {hasHeader && (
        <div
          className={[
            'flex items-start justify-between gap-3',
            seamless ? '' : 'mb-3.5 border-b border-[var(--clay-border)] pb-3',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <div className="flex min-w-0 items-start gap-2.5">
            {icon && (
              <span className="clay-raised-sm mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--clay-radius-xs)] text-[var(--clay-lavender)]">
                {icon}
              </span>
            )}
            <div className="min-w-0">
              {title && (
                <h3 className="clay-title truncate text-sm font-bold leading-tight">
                  {title}
                </h3>
              )}
              {subtitle && (
                <p className="clay-muted mt-0.5 text-[11px] leading-snug">{subtitle}</p>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {meta && <span className="clay-muted text-[11px] font-medium">{meta}</span>}
            {action}
          </div>
        </div>
      )}
      <div className={fill ? 'min-h-0 flex-1' : ''}>{children}</div>
    </div>
  );
}
