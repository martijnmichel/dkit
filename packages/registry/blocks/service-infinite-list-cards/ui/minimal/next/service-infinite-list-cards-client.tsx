"use client";

import { InfiniteList } from "@/components/dkit/infinite-list";
import {
  loadServiceInfinitePage,
  type ServiceInfiniteRow,
} from "./service-infinite-list-cards-actions";
import type { Pagination } from "@/lib/dkit/helpers";

export function ServiceInfiniteListCardsClient({
  initialRows,
  initialPagination,
}: {
  initialRows: ServiceInfiniteRow[];
  initialPagination: Pagination;
}) {
  return (
    <InfiniteList
      initialRows={initialRows}
      initialPagination={initialPagination}
      loadPage={loadServiceInfinitePage}
      empty={
        <p style={{ textAlign: "center", color: "#666", padding: "2rem 0" }}>
          No published services yet.
        </p>
      }
      renderLoadMore={({ pending, onClick, loadMoreLabel, loadingLabel }) => (
        <div style={{ marginTop: "2.5rem", textAlign: "center" }}>
          <button type="button" onClick={onClick} disabled={pending}>
            {pending ? loadingLabel : loadMoreLabel}
          </button>
        </div>
      )}
    >
      {(rows) => (
        <div
          style={{
            display: "grid",
            gap: "1.25rem",
            gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
          }}
        >
          {rows.map((row) => (
            <a
              key={row.id}
              href={row.href}
              style={{ textDecoration: "none", color: "inherit" }}
            >
              {row.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={row.imageUrl}
                  alt=""
                  style={{
                    width: "100%",
                    aspectRatio: "16 / 9",
                    objectFit: "cover",
                    borderRadius: 8,
                  }}
                />
              ) : (
                <div
                  style={{
                    width: "100%",
                    aspectRatio: "16 / 9",
                    background: "#eee",
                    borderRadius: 8,
                  }}
                />
              )}
              <h2 style={{ margin: "0.75rem 0 0.25rem", fontSize: "1.25rem" }}>
                {row.title}
              </h2>
              {row.summary ? (
                <p style={{ margin: 0, color: "#666", fontSize: "0.9rem" }}>
                  {row.summary}
                </p>
              ) : null}
              {row.price_label ? (
                <p style={{ marginTop: "0.5rem", fontWeight: 600 }}>
                  {row.price_label}
                </p>
              ) : null}
            </a>
          ))}
        </div>
      )}
    </InfiniteList>
  );
}
