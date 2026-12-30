import * as React from 'react';

type ClayButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'default' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  /** Optional leading icon node. */
  icon?: React.ReactNode;
};

const SIZE: Record<NonNullable<ClayButtonProps['size']>, string> = {
  sm: 'h-8 px-3 text-[12px] gap-1.5',
  md: 'h-10 px-4 text-[13px] gap-2',
  lg: 'h-12 px-6 text-[14px] gap-2.5',
  icon: 'h-10 w-10 justify-center text-[13px]',
};

const VARIANT: Record<NonNullable<ClayButtonProps['variant']>, string> = {
  primary:
    'text-white bg-zinc-950 hover:bg-zinc-800 border border-zinc-900 shadow-[var(--clay-shadow-out-sm)]',
  default: 'clay-raised-sm text-[var(--clay-ink)]',
  ghost:
    'bg-transparent text-[var(--clay-ink-soft)] shadow-none hover:bg-[rgba(16,24,40,0.05)]',
  danger:
    'text-white bg-[var(--clay-rose)] shadow-[var(--clay-shadow-out-sm)] hover:brightness-105',
};

/**
 * Clay button. Raised by default, squishes into an inset on press.
 */
export function ClayButton({
  variant = 'default',
  size = 'md',
  icon,
  className = '',
  children,
  ...rest
}: ClayButtonProps) {
  return (
    <button
      className={[
        'inline-flex items-center rounded-[var(--clay-radius-sm)] font-medium',
        'clay-pressable clay-focus select-none whitespace-nowrap',
        'disabled:opacity-45 disabled:pointer-events-none',
        SIZE[size],
        VARIANT[variant],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}
