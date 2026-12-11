"use client";

import { InfiniteList } from "@/components/dkit/infinite-list";
import {
  loadProductInfinitePage,
  type ProductInfiniteRow,
} from "./product-infinite-list-actions";
import type { Pagination } from "@/lib/dkit/helpers";
import { ProductRow } from "@/components/dkit/products/row";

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
      empty={<p>No published products yet.</p>}
    >
      {(rows) => (
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {rows.map((row) => (
            <li key={row.id}>
              <ProductRow
                href={row.href}
                title={row.title}
                summary={row.summary}
                priceText={row.price}
                imageUrl={row.imageUrl}
              />
            </li>
          ))}
        </ul>
      )}
    </InfiniteList>
  );
}
