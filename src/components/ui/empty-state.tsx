'use client';

import React from 'react';

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

/**
 * Consistent empty / no-data panel.
 */
export function EmptyState({
  title,
  description,
  icon,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center py-10 px-6 ${className}`}
    >
      {icon && (
        <div className="clay-sunken mb-3 flex h-11 w-11 items-center justify-center rounded-[var(--clay-radius-sm)] text-[var(--clay-ink-muted)]">
          {icon}
        </div>
      )}
      <h4 className="clay-title text-sm font-bold">{title}</h4>
      {description && (
        <p className="clay-muted mt-1 max-w-sm text-xs leading-relaxed">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
