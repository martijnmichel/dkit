"use client";

import { InfiniteList } from "@/components/dkit/infinite-list";
import {
  loadBlogInfinitePage,
  type BlogInfiniteRow,
} from "./blog-infinite-list-actions";
import type { Pagination } from "@/lib/dkit/helpers";

export function BlogInfiniteListClient({
  initialRows,
  initialPagination,
}: {
  initialRows: BlogInfiniteRow[];
  initialPagination: Pagination;
}) {
  return (
    <InfiniteList
      initialRows={initialRows}
      initialPagination={initialPagination}
      loadPage={loadBlogInfinitePage}
      empty={
        <p className="rounded-xl border border-dashed border-border bg-muted/40 px-6 py-10 text-center text-muted-foreground">
          No published posts yet.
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
                  <span className="font-heading block text-xl font-medium tracking-tight text-foreground transition-colors group-hover:text-primary">
                    {row.title}
                  </span>
                  {row.excerpt ? (
                    <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">
                      {row.excerpt}
                    </span>
                  ) : null}
                  <span className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                    {row.avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={row.avatar}
                        alt=""
                        className="h-5 w-5 rounded-full object-cover"
                      />
                    ) : null}
                    {row.name ? <span>{row.name}</span> : null}
                    {row.published_at ? (
                      <time dateTime={row.published_at}>
                        {new Date(row.published_at).toLocaleDateString(
                          undefined,
                          {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          },
                        )}
                      </time>
                    ) : null}
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </InfiniteList>
  );
}
