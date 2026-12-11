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
      empty={<p>No published products yet.</p>}
    >
      {(rows) => (
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {rows.map((row) => (
            <li
              key={row.id}
              style={{
                display: "flex",
                gap: "1rem",
                padding: "1rem 0",
                borderBottom: "1px solid var(--dkit-border, #ddd)",
              }}
            >
              {row.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={row.imageUrl}
                  alt=""
                  style={{
                    width: 64,
                    height: 64,
                    objectFit: "cover",
                    flexShrink: 0,
                  }}
                />
              ) : null}
              <div style={{ minWidth: 0, flex: 1 }}>
                <h3 style={{ margin: "0 0 0.25rem", fontSize: "1.125rem" }}>
                  <a href={row.href}>{row.title}</a>
                </h3>
                {row.priceText ? (
                  <p
                    style={{
                      margin: "0.25rem 0",
                      fontSize: "0.875rem",
                      fontWeight: 600,
                      color: "var(--dkit-accent, #0F766E)",
                    }}
                  >
                    {row.priceText}
                  </p>
                ) : null}
                {row.summary ? (
                  <p
                    style={{
                      margin: "0.25rem 0 0",
                      fontSize: "0.875rem",
                      color: "var(--dkit-muted, #555)",
                    }}
                  >
                    {row.summary}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </InfiniteList>
  );
}
