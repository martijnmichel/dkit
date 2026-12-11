"use client";

import { InfiniteList } from "@/components/dkit/infinite-list";
import {
  loadProductInfiniteCardPage,
  type ProductInfiniteCardRow,
  type ProductInfiniteFilters,
} from "./product-infinite-list-cards-actions";
import type { Pagination } from "@/lib/dkit/helpers";
import { ProductCard } from "@/components/dkit/products/card";

export function ProductInfiniteListCardsClient({
  initialRows,
  initialPagination,
  filters = {},
}: {
  initialRows: ProductInfiniteCardRow[];
  initialPagination: Pagination;
  filters?: ProductInfiniteFilters;
}) {
  return (
    <InfiniteList
      initialRows={initialRows}
      initialPagination={initialPagination}
      loadPage={(page) => loadProductInfiniteCardPage(page, filters)}
      empty={
        <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
          No published products yet.
        </p>
      }
    >
      {(rows) => (
        <div className="grid gap-5 sm:grid-cols-2">
          {rows.map((row) => (
            <ProductCard
              key={row.id}
              href={row.href}
              title={row.title}
              summary={row.summary}
              priceText={row.price}
              imageUrl={row.imageUrl}
            />
          ))}
        </div>
      )}
    </InfiniteList>
  );
}
