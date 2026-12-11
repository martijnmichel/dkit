import { loadProductInfinitePage } from "./product-infinite-list-actions";
import { ProductInfiniteListClient } from "./product-infinite-list-client";

export async function ProductInfiniteList() {
  const first = await loadProductInfinitePage(1);

  return (
    <section>
      <header>
        <p className="dkit-label">Catalog</p>
        <h1 className="dkit-headline">Products</h1>
      </header>
      <ProductInfiniteListClient
        initialRows={first.rows}
        initialPagination={first.pagination}
      />
    </section>
  );
}
