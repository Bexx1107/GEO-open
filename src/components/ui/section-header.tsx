'use client';

import React from 'react';

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  /** Optional right-aligned meta text (e.g. counts). */
  meta?: React.ReactNode;
  className?: string;
}

/**
 * Consistent section header — title + subtitle + optional icon/action.
 * Used to break dashboard panels into scannable groups.
 */
export function SectionHeader({
  title,
  subtitle,
  icon,
  action,
  meta,
  className = '',
}: SectionHeaderProps) {
  return (
    <div className={`flex items-start justify-between gap-3 ${className}`}>
      <div className="flex min-w-0 items-start gap-2.5">
        {icon && (
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center text-zinc-400">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h3 className="clay-title truncate text-sm font-bold leading-tight">{title}</h3>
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
  );
}
