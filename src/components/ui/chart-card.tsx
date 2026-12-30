'use client';

import React from 'react';

interface ChartCardProps {
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/**
 * Reusable dashboard chart card — consistent surface, header, and padding.
 * Keeps the minimal zinc/white aesthetic while giving charts a clean frame.
 */
export function ChartCard({
  title,
  subtitle,
  icon,
  action,
  children,
  className = '',
}: ChartCardProps) {
  return (
    <div className={`clay-raised p-4 sm:p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            {title && (
              <div className="flex items-center gap-2">
                {icon && <span className="shrink-0 text-[var(--clay-ink-muted)]">{icon}</span>}
                <h3 className="clay-title truncate text-sm font-bold tracking-tight">
                  {title}
                </h3>
              </div>
            )}
            {subtitle && (
              <p className="clay-muted text-[11px] leading-snug">{subtitle}</p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </div>
  );
}
