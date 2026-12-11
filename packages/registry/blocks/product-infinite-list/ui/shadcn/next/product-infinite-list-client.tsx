"use client";

import { InfiniteList } from "@/components/dkit/infinite-list";
import {
  loadProductInfinitePage,
  type ProductInfiniteRow,
} from "./product-infinite-list-actions";
import type { Pagination } from "@/lib/dkit/helpers";

export function ProductInfiniteListClient({
  initialRows,
  initialPagination,
  loadPage = loadProductInfinitePage,
}: {
  initialRows: ProductInfiniteRow[];
  initialPagination: Pagination;
  loadPage?: typeof loadProductInfinitePage;
}) {
  return (
    <InfiniteList
      initialRows={initialRows}
      initialPagination={initialPagination}
      loadPage={loadPage}
      empty={
        <p className="rounded-xl border border-dashed border-border bg-muted/40 px-6 py-10 text-center text-muted-foreground">
          No published products yet.
        </p>
      }
    >
      {(rows) => (
        <ul className="space-y-1">
          {rows.map((row, i) => (
            <li key={row.id}>
              <a
                href={row.href}
                className="group flex gap-5 rounded-xl px-4 py-5 transition-colors hover:bg-muted/60"
              >
                {row.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={row.imageUrl}
                    alt=""
                    className="mt-0.5 h-16 w-16 shrink-0 rounded-lg object-cover ring-1 ring-border"
                  />
                ) : (
                  <span className="mt-1 w-8 shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-xl font-medium tracking-tight text-foreground transition-colors group-hover:text-primary">
                    {row.title}
                  </span>
                  {row.summary ? (
                    <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">
                      {row.summary}
                    </span>
                  ) : null}
                  {row.price ? (
                    <span className="mt-2 block text-xs font-medium text-primary">
                      {row.price}
                    </span>
                  ) : null}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </InfiniteList>
  );
}
