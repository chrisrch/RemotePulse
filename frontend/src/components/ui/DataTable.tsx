import type { ReactNode } from 'react';
import { Button } from './Button';
import { Icon } from './Icon';

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => ReactNode;
  className?: string;
}

interface Props<T> {
  columns: Column<T>[];
  rows: T[];
  loading?: boolean;
  error?: string | null;
  emptyText?: string;
  emptyIcon?: ReactNode;
  rowKey: (row: T) => string;
  page: number;
  limit: number;
  total: number;
  onPageChange: (page: number) => void;
  actions?: (row: T) => ReactNode;
}

function renderCell<T>(col: Column<T>, row: T): ReactNode {
  return col.render ? col.render(row) : String((row as Record<string, unknown>)[col.key] ?? '-');
}

/**
 * Reusable paginated data table with loading / error / empty states.
 * Renders a real table on tablet/desktop and stacked cards on phones.
 */
export function DataTable<T>({
  columns,
  rows,
  loading,
  error,
  emptyText = 'No data found',
  emptyIcon,
  rowKey,
  page,
  limit,
  total,
  onPageChange,
  actions,
}: Props<T>) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const colCount = columns.length + (actions ? 1 : 0);
  const primary = columns[0];
  const rest = columns.slice(1);
  // Keep existing rows mounted while a new page/filter loads so the table
  // height does not collapse and clamp the page scroll position to the top.
  const showSkeleton = Boolean(loading) && rows.length === 0;
  const dimmed = Boolean(loading) && rows.length > 0;

  const emptyBlock = (
    <div className="px-6 py-14 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
        {emptyIcon ?? <Icon name="info" size={22} />}
      </div>
      <p className="text-sm font-medium text-slate-600">{emptyText}</p>
    </div>
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
      {error ? (
        <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-500">
            <Icon name="alert" size={20} />
          </div>
          <p className="text-sm font-medium text-slate-700">Could not load data</p>
          <p className="text-xs text-rose-600">{error}</p>
        </div>
      ) : showSkeleton ? (
        <>
          {/* Desktop / tablet skeleton */}
          <div className="hidden overflow-x-auto md:block">
            <table className="min-w-full border-separate border-spacing-0 text-sm">
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={`sticky top-0 border-b border-slate-200 bg-slate-50/80 px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 backdrop-blur ${col.className ?? ''}`}
                    >
                      {col.header}
                    </th>
                  ))}
                  {actions && (
                    <th className="sticky top-0 border-b border-slate-200 bg-slate-50/80 px-5 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500 backdrop-blur">
                      Actions
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: Math.min(4, limit) }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={colCount} className="border-b border-slate-100 px-5 py-4">
                      <div className="flex items-center gap-4">
                        <div className="h-9 w-9 shrink-0 animate-pulse rounded-lg bg-slate-200/80" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3.5 w-2/5 animate-pulse rounded bg-slate-200/80" />
                          <div className="h-3 w-1/4 animate-pulse rounded bg-slate-100" />
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Mobile skeleton */}
          <div className="divide-y divide-slate-100 md:hidden">
            {Array.from({ length: Math.min(3, limit) }).map((_, i) => (
              <div key={i} className="space-y-3 p-4">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-slate-200/80" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-1/2 animate-pulse rounded bg-slate-200/80" />
                    <div className="h-3 w-2/3 animate-pulse rounded bg-slate-100" />
                  </div>
                </div>
                <div className="h-3 w-1/3 animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
        </>
      ) : rows.length === 0 ? (
        emptyBlock
      ) : (
        <div className={`transition-opacity ${dimmed ? 'pointer-events-none opacity-60' : ''}`} aria-busy={dimmed}>
          {/* Desktop / tablet table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="min-w-full border-separate border-spacing-0 text-sm">
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={`sticky top-0 border-b border-slate-200 bg-slate-50/80 px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500 backdrop-blur ${col.className ?? ''}`}
                    >
                      {col.header}
                    </th>
                  ))}
                  {actions && (
                    <th className="sticky top-0 border-b border-slate-200 bg-slate-50/80 px-5 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500 backdrop-blur">
                      Actions
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={rowKey(row)} className="group transition-colors hover:bg-slate-50/70">
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`border-b border-slate-100 px-5 py-3.5 align-middle text-slate-700 last:border-b-0 ${col.className ?? ''}`}
                      >
                        {renderCell(col, row)}
                      </td>
                    ))}
                    {actions && (
                      <td className="border-b border-slate-100 px-5 py-3.5 text-right align-middle last:border-b-0">
                        {actions(row)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="divide-y divide-slate-100 md:hidden">
            {rows.map((row) => (
              <div key={rowKey(row)} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">{renderCell(primary, row)}</div>
                  {actions && <div className="flex shrink-0 items-center">{actions(row)}</div>}
                </div>
                {rest.length > 0 && (
                  <dl className="space-y-2.5 rounded-xl bg-slate-50/70 px-3 py-2.5 text-sm">
                    {rest.map((col) => (
                      <div key={col.key} className="flex items-start justify-between gap-3">
                        <dt className="shrink-0 pt-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                          {col.header}
                        </dt>
                        <dd className="min-w-0 text-right text-slate-700">{renderCell(col, row)}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/40 px-4 py-3 text-xs text-slate-500 sm:px-5">
        <span className="w-full text-center sm:w-auto sm:text-left">
          {total === 0 ? '0 results' : `Showing ${(page - 1) * limit + 1}–${Math.min(page * limit, total)} of ${total}`}
        </span>
        <div className="flex w-full items-center justify-center gap-2 sm:w-auto">
          <Button
            size="sm"
            variant="secondary"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label="Previous page"
          >
            <Icon name="chevronLeft" size={15} />
          </Button>
          <span className="min-w-[90px] text-center font-medium text-slate-600">
            Page {page} of {totalPages}
          </span>
          <Button
            size="sm"
            variant="secondary"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label="Next page"
          >
            <Icon name="chevronRight" size={15} />
          </Button>
        </div>
      </div>
    </div>
  );
}
