"use client";

import { InfiniteList } from "@/components/dkit/infinite-list";
import {
  loadProductInfiniteCardPage,
  type ProductInfiniteCardRow,
} from "./product-infinite-list-cards-actions";
import type { Pagination } from "@/lib/dkit/helpers";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function ProductInfiniteListCardsClient({
  initialRows,
  initialPagination,
  loadPage = loadProductInfiniteCardPage,
}: {
  initialRows: ProductInfiniteCardRow[];
  initialPagination: Pagination;
  loadPage?: typeof loadProductInfiniteCardPage;
}) {
  return (
    <InfiniteList
      initialRows={initialRows}
      initialPagination={initialPagination}
      loadPage={loadPage}
      empty={
        <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
          No published products yet.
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
                    className="aspect-[16/10] w-full object-cover"
                  />
                ) : (
                  <div className="aspect-[16/10] w-full bg-muted" />
                )}
                <CardHeader>
                  {row.price ? (
                    <Badge variant="secondary" className="mb-1 w-fit">
                      {row.price}
                    </Badge>
                  ) : null}
                  <CardTitle className="text-xl transition-colors group-hover:text-primary">
                    {row.title}
                  </CardTitle>
                </CardHeader>
                {row.summary ? (
                  <CardContent className="flex-1">
                    <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                      {row.summary}
                    </p>
                  </CardContent>
                ) : (
                  <div className="flex-1" />
                )}
                <CardFooter className="mt-auto">
                  <span className="text-sm font-medium text-primary">
                    View product →
                  </span>
                </CardFooter>
              </Card>
            </a>
          ))}
        </div>
      )}
    </InfiniteList>
  );
}
