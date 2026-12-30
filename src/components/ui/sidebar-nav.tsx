'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface NavItem<T extends string = string> {
  key: T;
  label: string;
  icon: React.ReactNode;
  badge?: string | number;
  disabled?: boolean;
  /** Optional tone for the badge (clay palette name). */
  badgeTone?: 'neutral' | 'lavender' | 'mint' | 'peach' | 'sky' | 'butter' | 'rose';
}

interface SidebarNavProps<T extends string = string> {
  items: NavItem<T>[];
  value: T;
  onChange: (key: T) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  /** Rendered at the top of the rail (logo / brand). */
  header?: React.ReactNode;
  /** Rendered at the bottom of the rail (user / actions). */
  footer?: React.ReactNode;
  /** Optional docked widget (e.g. running audit progress) rendered right above footer. */
  dockedWidget?: React.ReactNode;
  /** Optional group label above the items. */
  groupLabel?: string;
  /** Optional second group, rendered below a divider. */
  secondaryLabel?: string;
  secondaryItems?: NavItem<T>[];
}

const BADGE_TONE: Record<NonNullable<NavItem['badgeTone']>, { bg: string; fg: string }> = {
  neutral: { bg: 'rgba(16,24,40,0.06)', fg: 'var(--clay-ink-soft)' },
  lavender: { bg: 'rgba(94,92,230,0.14)', fg: '#4a49c4' },
  mint: { bg: 'rgba(52,199,89,0.16)', fg: '#1f8a3d' },
  peach: { bg: 'rgba(255,159,10,0.16)', fg: '#b26a00' },
  sky: { bg: 'rgba(10,132,255,0.14)', fg: '#0a6cd4' },
  butter: { bg: 'rgba(255,214,10,0.18)', fg: '#9a7a00' },
  rose: { bg: 'rgba(255,55,95,0.14)', fg: '#d11a3f' },
};

/**
 * Persistent left navigation rail — the backbone of the dashboard shell.
 * Clay-styled: the active item is a raised puck, everything else sits flat
 * on the rail so we never stack raised-on-raised.
 */
export function SidebarNav<T extends string = string>({
  items,
  value,
  onChange,
  collapsed,
  onToggleCollapse,
  header,
  dockedWidget,
  footer,
  groupLabel,
  secondaryLabel,
  secondaryItems,
}: SidebarNavProps<T>) {
  const renderItem = (item: NavItem<T>) => {
    const active = item.key === value;
    const tone = BADGE_TONE[item.badgeTone ?? 'neutral'];
    return (
      <button
        key={item.key}
        type="button"
        disabled={item.disabled}
        aria-current={active ? 'page' : undefined}
        onClick={() => onChange(item.key)}
        title={collapsed ? item.label : undefined}
        className={[
          'clay-focus flex w-full items-center rounded-[var(--clay-radius-sm)] px-2.5 py-2 text-[12px] font-medium transition-colors duration-150 disabled:opacity-40 overflow-hidden cursor-pointer',
          active
            ? 'bg-zinc-950 text-white font-semibold shadow-xs'
            : 'clay-muted hover:text-[var(--clay-ink)] hover:bg-zinc-100/80',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <span className="shrink-0 w-6 flex items-center justify-center [&>svg]:h-4 [&>svg]:w-4">{item.icon}</span>
        <span
          className={`flex-1 truncate text-left ml-2 transition-opacity duration-150 ${
            collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          {item.label}
        </span>
        {!collapsed && item.badge != null && (
          <span
            className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums shrink-0"
            style={
              active
                ? { backgroundColor: 'rgba(255,255,255,0.16)', color: '#ffffff' }
                : { backgroundColor: tone.bg, color: tone.fg }
            }
          >
            {item.badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <aside
      className={`flex shrink-0 flex-col bg-[var(--clay-surface)] transition-[width] duration-200 ease-in-out overflow-hidden ${
        collapsed ? 'w-[64px]' : 'w-[224px]'
      }`}
      style={{ boxShadow: 'var(--clay-shadow-out-sm)' }}
    >
      <div className="flex h-16 shrink-0 items-center overflow-hidden">
        {header}
      </div>

      <nav aria-label="Glavna navigacija" className="no-scrollbar flex-1 overflow-y-auto space-y-0.5 px-2.5 py-3">
        {groupLabel && (
          <div
            className={`clay-muted px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-wider transition-opacity duration-150 ${
              collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          >
            {groupLabel}
          </div>
        )}
        {items.map(renderItem)}

        {secondaryItems && secondaryItems.length > 0 && (
          <>
            <div className="my-2.5 h-px bg-[rgba(16,24,40,0.08)]" />
            {secondaryLabel && (
              <div
                className={`clay-muted px-2.5 pb-1.5 text-[10px] font-bold uppercase tracking-wider transition-opacity duration-150 ${
                  collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
                }`}
              >
                {secondaryLabel}
              </div>
            )}
            {secondaryItems.map(renderItem)}
          </>
        )}

      </nav>

      {dockedWidget && (
        <div className="shrink-0 px-2 pb-2 pt-1">
          {dockedWidget}
        </div>
      )}

      {/* Bottom utility footer anchored cleanly at rail bottom */}
      <div className="shrink-0 border-t border-[rgba(16,24,40,0.08)] px-2.5 py-2.5 space-y-1">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="clay-focus clay-muted flex w-full items-center rounded-[var(--clay-radius-sm)] px-2.5 py-1.5 text-[11px] font-medium transition-colors hover:bg-zinc-100/80 hover:text-[var(--clay-ink)] cursor-pointer overflow-hidden"
          title={collapsed ? 'Expand stransko vrstico' : 'Collapse stransko vrstico'}
        >
          <span className="shrink-0 w-6 flex items-center justify-center">
            {collapsed ? (
              <ChevronRight className="h-4 w-4 shrink-0" />
            ) : (
              <ChevronLeft className="h-4 w-4 shrink-0" />
            )}
          </span>
          <span
            className={`flex-1 truncate text-left ml-2 transition-opacity duration-150 ${
              collapsed ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          >
            Collapse
          </span>
        </button>
        {footer}
      </div>
    </aside>
  );
}
