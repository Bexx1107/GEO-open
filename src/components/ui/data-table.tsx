'use client';

import React, { useMemo, useState } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown, Search } from 'lucide-react';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  /** Cell renderer. */
  render: (row: T, index: number) => React.ReactNode;
  /** Value used for sorting; omit to disable sorting on this column. */
  sortValue?: (row: T) => string | number;
  align?: 'left' | 'right' | 'center';
  /** Tailwind width class, e.g. 'w-24'. */
  width?: string;
  className?: string;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => string;
  /** Enable the search box (searches `searchText`). */
  searchable?: boolean;
  searchText?: (row: T) => string;
  searchPlaceholder?: string;
  /** Initial sort column key. */
  defaultSortKey?: string;
  defaultSortDir?: 'asc' | 'desc';
  /** Rows per page; 0 = no pagination. */
  pageSize?: number;
  emptyLabel?: string;
  onRowClick?: (row: T) => void;
  dense?: boolean;
  className?: string;
}

/**
 * Sortable, searchable, paginated table shell — used for every "raw data"
 * view so tables stay reachable behind the charts.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  searchable = false,
  searchText,
  searchPlaceholder = 'Search…',
  defaultSortKey,
  defaultSortDir = 'desc',
  pageSize = 0,
  emptyLabel = 'No data',
  onRowClick,
  dense = false,
  className = '',
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | undefined>(defaultSortKey);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(defaultSortDir);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    if (!searchable || !query.trim() || !searchText) return rows;
    const q = query.trim().toLowerCase();
    return rows.filter((r) => searchText(r).toLowerCase().includes(q));
  }, [rows, query, searchable, searchText]);

  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return filtered;
    const copy = [...filtered];
    copy.sort((a, b) => {
      const av = col.sortValue!(a);
      const bv = col.sortValue!(b);
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      const as = String(av);
      const bs = String(bv);
      return sortDir === 'asc' ? as.localeCompare(bs) : bs.localeCompare(as);
    });
    return copy;
  }, [filtered, sortKey, sortDir, columns]);

  const totalPages = pageSize > 0 ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1;
  const safePage = Math.min(page, totalPages - 1);
  const paged =
    pageSize > 0 ? sorted.slice(safePage * pageSize, safePage * pageSize + pageSize) : sorted;

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
    setPage(0);
  };

  const cellPad = dense ? 'px-2.5 py-1.5' : 'px-3 py-2.5';

  return (
    <div className={className}>
      {searchable && (
        <div className="relative mb-3 max-w-xs">
          <Search
            className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--clay-ink-muted)' }}
          />
          <input
            maxLength={100}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder={searchPlaceholder}
            className="clay-sunken-sm clay-focus w-full pl-8 pr-3 py-1.5 text-xs"
            style={{ color: 'var(--clay-ink)' }}
          />
        </div>
      )}

      <div className="overflow-x-auto no-scrollbar clay-sunken-sm">
        <table className="w-full border-collapse">
          <thead>
            <tr style={{ background: 'var(--clay-sunken)' }}>
              {columns.map((col) => {
                const sortable = !!col.sortValue;
                const active = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    className={`${cellPad} text-[10px] font-bold uppercase tracking-wide whitespace-nowrap ${
                      col.align === 'right'
                        ? 'text-right'
                        : col.align === 'center'
                          ? 'text-center'
                          : 'text-left'
                    } ${col.width || ''} ${col.className || ''}`}
                    style={{ color: 'var(--clay-ink-muted)' }}
                  >
                    {sortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className={`inline-flex items-center gap-1 transition-colors hover:text-[var(--clay-ink)] ${
                          active ? 'clay-title' : ''
                        }`}
                      >
                        {col.header}
                        {active ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="w-3 h-3" />
                          ) : (
                            <ArrowDown className="w-3 h-3" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 opacity-40" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {paged.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-3 py-8 text-center text-xs clay-muted"
                >
                  {emptyLabel}
                </td>
              </tr>
            ) : (
              paged.map((row, i) => (
                <tr
                  key={rowKey(row, i)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`transition-colors ${onRowClick ? 'cursor-pointer hover:bg-white/60' : ''}`}
                  style={{ borderTop: '1px solid var(--clay-sunken-deep)' }}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`${cellPad} text-xs ${
                        col.align === 'right'
                          ? 'text-right'
                          : col.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                      } ${col.className || ''}`}
                      style={{ color: 'var(--clay-ink-soft)' }}
                    >
                      {col.render(row, i)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pageSize > 0 && totalPages > 1 && (
        <div className="flex items-center justify-between mt-3">
          <span className="text-[11px] clay-muted">
            {safePage * pageSize + 1}–{Math.min((safePage + 1) * pageSize, sorted.length)} /{' '}
            {sorted.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safePage === 0}
              onClick={() => setPage(safePage - 1)}
              className="clay-raised-sm clay-pressable px-2 py-1 text-[11px] font-semibold disabled:opacity-40"
              style={{ color: 'var(--clay-ink-soft)' }}
            >
              ‹
            </button>
            <span className="text-[11px] clay-muted px-1 tabular-nums">
              {safePage + 1} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage(safePage + 1)}
              className="clay-raised-sm clay-pressable px-2 py-1 text-[11px] font-semibold disabled:opacity-40"
              style={{ color: 'var(--clay-ink-soft)' }}
            >
              ›
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
