import * as React from 'react';

type ClayTooltipProps = {
  label?: React.ReactNode;
  rows: { label: React.ReactNode; value: React.ReactNode; color?: string }[];
};

/**
 * Shared chart tooltip surface. Raised clay so it floats above the sunken
 * plot well.
 */
export function ClayTooltip({ label, rows }: ClayTooltipProps) {
  return (
    <div className="clay-raised-sm px-3 py-2 text-[12px]">
      {label != null && (
        <div className="mb-1 font-semibold text-[var(--clay-ink)]">{label}</div>
      )}
      <div className="flex flex-col gap-0.5">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-[var(--clay-ink-muted)]">
              {r.color && (
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: r.color }}
                />
              )}
              {r.label}
            </span>
            <span className="num-mono font-semibold text-[var(--clay-ink)]">
              {r.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
