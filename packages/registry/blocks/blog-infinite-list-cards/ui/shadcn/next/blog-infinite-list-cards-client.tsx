"use client";

import { InfiniteList } from "@/components/dkit/infinite-list";
import {
  loadBlogInfinitePage,
  type BlogInfiniteRow,
} from "./blog-infinite-list-cards-actions";
import type { Pagination } from "@/lib/dkit/helpers";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function BlogInfiniteListCardsClient({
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
        <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
          No published posts yet.
        </p>
      }
    >
      {(rows) => (
        <div className="grid gap-5 sm:grid-cols-2">
          {rows.map((row) => (
            <a
              key={row.id}
              href={row.href}
              className="group block h-full no-underline transition hover:-translate-y-0.5"
            >
              <Card className="h-full overflow-hidden pt-0 shadow-sm transition group-hover:border-primary/40 group-hover:shadow-md">
                {row.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={row.imageUrl}
                    alt=""
                    className="aspect-[16/9] w-full object-cover"
                  />
                ) : (
                  <div className="aspect-[16/9] w-full bg-muted" />
                )}
                <CardHeader>
                  {row.published_at ? (
                    <CardDescription>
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
                    </CardDescription>
                  ) : null}
                  <CardTitle className="text-2xl transition-colors group-hover:text-primary">
                    {row.title}
                  </CardTitle>
                </CardHeader>
                {row.excerpt ? (
                  <CardContent className="flex-1">
                    <p className="line-clamp-3 text-sm text-muted-foreground">
                      {row.excerpt}
                    </p>
                  </CardContent>
                ) : (
                  <div className="flex-1" />
                )}
                {row.name ? (
                  <CardFooter className="mt-auto gap-2 text-xs text-muted-foreground">
                    {row.avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={row.avatar}
                        alt=""
                        className="h-5 w-5 rounded-full object-cover"
                      />
                    ) : null}
                    <span>{row.name}</span>
                  </CardFooter>
                ) : null}
              </Card>
            </a>
          ))}
        </div>
      )}
    </InfiniteList>
  );
}
