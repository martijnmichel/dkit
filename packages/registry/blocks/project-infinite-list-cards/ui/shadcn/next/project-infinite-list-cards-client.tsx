"use client";

import { InfiniteList } from "@/components/dkit/infinite-list";
import {
  loadProjectInfinitePage,
  type ProjectInfiniteRow,
} from "./project-infinite-list-cards-actions";
import type { Pagination } from "@/lib/dkit/helpers";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function ProjectInfiniteListCardsClient({
  initialRows,
  initialPagination,
}: {
  initialRows: ProjectInfiniteRow[];
  initialPagination: Pagination;
}) {
  return (
    <InfiniteList
      initialRows={initialRows}
      initialPagination={initialPagination}
      loadPage={loadProjectInfinitePage}
      empty={
        <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
          No published projects yet.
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
                  <CardTitle className="text-2xl transition-colors group-hover:text-primary">
                    {row.title}
                  </CardTitle>
                </CardHeader>
                {row.summary ? (
                  <CardContent className="flex-1">
                    <p className="line-clamp-3 text-sm text-muted-foreground">
                      {row.summary}
                    </p>
                  </CardContent>
                ) : (
                  <div className="flex-1" />
                )}
              </Card>
            </a>
          ))}
        </div>
      )}
    </InfiniteList>
  );
}
