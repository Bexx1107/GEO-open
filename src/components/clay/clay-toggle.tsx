'use client';

import * as React from 'react';

export type ClayToggleOption<T extends string = string> = {
  value: T;
  label: React.ReactNode;
};

type ClayToggleProps<T extends string = string> = {
  options: ClayToggleOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  className?: string;
};

/**
 * Segmented control. The track is sunken; the active segment is raised —
 * the classic clay "pressed-in rail with a floating puck".
 */
export function ClayToggle<T extends string = string>({
  options,
  value,
  onChange,
  size = 'md',
  className = '',
}: ClayToggleProps<T>) {
  return (
    <div
      role="tablist"
      className={[
        'clay-sunken inline-flex items-center gap-1 p-1',
        size === 'sm' ? 'h-8' : 'h-10',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={[
              'inline-flex items-center justify-center rounded-[var(--clay-radius-xs)]',
              'font-medium transition-all duration-200 whitespace-nowrap',
              size === 'sm' ? 'h-6 px-2.5 text-[11px]' : 'h-8 px-3.5 text-[12px]',
              active
                ? 'clay-raised-sm text-[var(--clay-ink)]'
                : 'text-[var(--clay-ink-muted)] hover:text-[var(--clay-ink-soft)]',
            ].join(' ')}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
