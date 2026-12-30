'use client';

import React from 'react';

export interface TabItem<T extends string = string> {
  key: T;
  label: string;
  icon?: React.ReactNode;
  /** Optional count/badge rendered after the label. */
  badge?: string | number;
  disabled?: boolean;
}

interface TabsProps<T extends string = string> {
  items: TabItem<T>[];
  value: T;
  onChange: (key: T) => void;
  /** 'segmented' = pill group (default), 'underline' = classic tab bar. */
  variant?: 'segmented' | 'underline';
  /** Stretch items to fill the container width. */
  fullWidth?: boolean;
  className?: string;
}

/**
 * Reusable tab control — replaces the hand-rolled segmented nav in page.tsx
 * and the admin panel. Two variants: segmented pills and underline tabs.
 */
export function Tabs<T extends string = string>({
  items,
  value,
  onChange,
  variant = 'segmented',
  fullWidth = false,
  className = '',
}: TabsProps<T>) {
  if (variant === 'underline') {
    return (
      <div
        className={`flex items-center gap-1 ${className}`}
        style={{ borderBottom: '1px solid var(--clay-sunken-deep)' }}
      >
        {items.map((item) => {
          const active = item.key === value;
          return (
            <button
              key={item.key}
              type="button"
              disabled={item.disabled}
              onClick={() => onChange(item.key)}
              className={`relative px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-40 ${
                active ? 'clay-title' : 'clay-muted hover:text-[var(--clay-ink)]'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge != null && (
                <span
                  className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                  style={{ background: 'var(--clay-sunken)', color: 'var(--clay-ink-soft)' }}
                >
                  {item.badge}
                </span>
              )}
              {active && (
                <span
                  className="absolute left-0 right-0 -bottom-px h-0.5 rounded-full"
                  style={{ background: 'var(--clay-lavender)' }}
                />
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className={`p-1 grid gap-1 clay-sunken-sm ${fullWidth ? 'w-full' : 'inline-grid'} ${className}`}
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((item) => {
        const active = item.key === value;
        return (
          <button
            key={item.key}
            type="button"
            disabled={item.disabled}
            onClick={() => onChange(item.key)}
            title={item.label}
            className={`px-2 py-1.5 rounded-[10px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all truncate disabled:opacity-40 ${
              active ? 'clay-raised-sm clay-title' : 'clay-muted hover:text-[var(--clay-ink)]'
            }`}
          >
            {item.icon}
            <span className="truncate">{item.label}</span>
            {item.badge != null && (
              <span
                className="text-[10px] font-bold px-1.5 py-0.5 rounded-full"
                style={{ background: 'var(--clay-sunken)', color: 'var(--clay-ink-soft)' }}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
