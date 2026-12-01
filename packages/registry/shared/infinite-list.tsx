"use client";

import {
  useState,
  useTransition,
  type ReactNode,
} from "react";
import type { Pagination } from "@/lib/dkit/helpers";

export type InfiniteListPage<T> = {
  rows: T[];
  pagination: Pagination;
};

export type InfiniteListLoadMoreProps = {
  pending: boolean;
  onClick: () => void;
  loadMoreLabel: string;
  loadingLabel: string;
};

function DefaultLoadMore({
  pending,
  onClick,
  loadMoreLabel,
  loadingLabel,
}: InfiniteListLoadMoreProps) {
  return (
    <div className="mt-10 flex justify-center">
      <button
        type="button"
        onClick={onClick}
        disabled={pending}
        className="rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-medium text-foreground transition hover:bg-muted disabled:opacity-60"
      >
        {pending ? loadingLabel : loadMoreLabel}
      </button>
    </div>
  );
}

/**
 * Shared load-more list shell used by blog / projects / services infinite blocks.
 * Blocks own row rendering; this owns pagination state + the load-more control.
 */
export function InfiniteList<T>({
  initialRows,
  initialPagination,
  loadPage,
  empty = null,
  children,
  loadMoreLabel = "Load more",
  loadingLabel = "Loading…",
  renderLoadMore,
}: {
  initialRows: T[];
  initialPagination: Pagination;
  loadPage: (page: number) => Promise<InfiniteListPage<T>>;
  empty?: ReactNode;
  children: (rows: T[]) => ReactNode;
  loadMoreLabel?: string;
  loadingLabel?: string;
  renderLoadMore?: (props: InfiniteListLoadMoreProps) => ReactNode;
}) {
  const [rows, setRows] = useState(initialRows);
  const [pagination, setPagination] = useState(initialPagination);
  const [pending, startTransition] = useTransition();

  function loadMore() {
    if (!pagination.hasMore || pending) return;
    startTransition(async () => {
      const next = await loadPage(pagination.page + 1);
      setRows((prev) => [...prev, ...next.rows]);
      setPagination(next.pagination);
    });
  }

  if (rows.length === 0) {
    return <>{empty}</>;
  }

  const loadMoreProps: InfiniteListLoadMoreProps = {
    pending,
    onClick: loadMore,
    loadMoreLabel,
    loadingLabel,
  };

  return (
    <div>
      {children(rows)}
      {pagination.hasMore
        ? (renderLoadMore?.(loadMoreProps) ?? (
            <DefaultLoadMore {...loadMoreProps} />
          ))
        : null}
    </div>
  );
}
