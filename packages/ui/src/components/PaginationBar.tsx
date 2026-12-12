'use client';

import React, { useEffect, useMemo, useState } from 'react';

export const ADMIN_MAX_PAGE_SIZE = 10;

export interface PaginationBarProps {
  readonly page: number;
  readonly pageSize: number;
  readonly totalCount: number;
  readonly loading?: boolean;
  readonly onPageChange: (nextPage: number) => void;
}

export function PaginationBar({
  page,
  pageSize,
  totalCount,
  loading = false,
  onPageChange,
}: PaginationBarProps) {
  const safeSize = Math.max(1, Math.min(pageSize, ADMIN_MAX_PAGE_SIZE));
  const totalPages = Math.max(1, Math.ceil(totalCount / safeSize));
  const safePage = Math.max(1, Math.min(page, totalPages));
  const start = totalCount === 0 ? 0 : (safePage - 1) * safeSize + 1;
  const end = Math.min(totalCount, safePage * safeSize);

  if (totalCount <= safeSize && safePage === 1) {
    return (
      <div className="flex items-center justify-between border-t border-hairline bg-surface px-4 py-2.5 text-xs text-ink-muted">
        <span className="font-medium tabular-nums">
          {totalCount === 0 ? 'Showing 0 records' : `Showing ${start}–${end} of ${totalCount}`}
        </span>
        <span className="font-mono text-[11px]">Page 1 of 1</span>
      </div>
    );
  }

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline bg-surface px-4 py-3 text-xs"
    >
      <span className="font-medium tabular-nums text-ink-muted">
        {totalCount === 0
          ? 'Showing 0 records'
          : `Showing ${start.toLocaleString()}–${end.toLocaleString()} of ${totalCount.toLocaleString()}`}
      </span>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={loading || safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          className="h-8 cursor-pointer rounded-lg border border-hairline bg-inset px-3 font-semibold text-ink-primary transition-colors hover:border-[#2563EB] disabled:cursor-not-allowed disabled:opacity-40"
        >
          ← Prev
        </button>
        <span className="px-1 font-mono font-semibold tabular-nums text-ink-primary">
          Page {safePage} of {totalPages}
        </span>
        <button
          type="button"
          disabled={loading || safePage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          className="h-8 cursor-pointer rounded-lg bg-[#2563EB] px-3 font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next →
        </button>
      </div>
    </nav>
  );
}

export function usePagination<T>(items: readonly T[], pageSize = ADMIN_MAX_PAGE_SIZE) {
  const safeSize = Math.max(1, Math.min(pageSize, ADMIN_MAX_PAGE_SIZE));
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(items.length / safeSize));

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const pageItems = useMemo(() => {
    const start = (page - 1) * safeSize;
    return items.slice(start, start + safeSize);
  }, [items, page, safeSize]);

  return {
    page,
    setPage,
    pageSize: safeSize,
    totalCount: items.length,
    totalPages,
    pageItems,
  };
}
