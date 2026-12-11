"use client";

import { InfiniteList } from "@/components/dkit/infinite-list";
import {
  loadProductInfinitePage,
  type ProductInfiniteFilters,
  type ProductInfiniteRow,
} from "./product-infinite-list-actions";
import type { Pagination } from "@/lib/dkit/helpers";
import { ProductRow } from "@/components/dkit/products/row";

export function ProductInfiniteListClient({
  initialRows,
  initialPagination,
  filters = {},
}: {
  initialRows: ProductInfiniteRow[];
  initialPagination: Pagination;
  filters?: ProductInfiniteFilters;
}) {
  return (
    <InfiniteList
      initialRows={initialRows}
      initialPagination={initialPagination}
      loadPage={(page) => loadProductInfinitePage(page, filters)}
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
              <ProductRow
                href={row.href}
                title={row.title}
                summary={row.summary}
                priceText={row.price}
                imageUrl={row.imageUrl}
                index={i}
              />
            </li>
          ))}
        </ul>
      )}
    </InfiniteList>
  );
}
