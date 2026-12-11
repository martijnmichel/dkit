"use client";

import { InfiniteList } from "@/components/dkit/infinite-list";
import {
  loadProductInfiniteCardPage,
  type ProductInfiniteCardRow,
} from "./product-infinite-list-cards-actions";
import type { Pagination } from "@/lib/dkit/helpers";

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
      empty={<p>No published products yet.</p>}
    >
      {(rows) => (
        <div className="dkit-grid">
          {rows.map((row) => (
            <a key={row.id} href={row.href} className="dkit-card-link">
              <div className="dkit-card">
                {row.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={row.imageUrl} alt="" />
                ) : (
                  <div className="dkit-card__placeholder" />
                )}
                <div className="dkit-card__body">
                  {row.price ? (
                    <span className="dkit-label">{row.price}</span>
                  ) : null}
                  <h2>{row.title}</h2>
                  {row.summary ? <p>{row.summary}</p> : null}
                  <span className="dkit-link">View product →</span>
                </div>
              </div>
            </a>
          ))}
        </div>
      )}
    </InfiniteList>
  );
}
