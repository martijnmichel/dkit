import { loadProductInfinitePage } from "./product-infinite-list-actions";
import { ProductInfiniteListClient } from "./product-infinite-list-client";
import { ProductBrowseControls } from "@/components/dkit/products/browse-controls";

export async function ProductInfiniteList() {
  const first = await loadProductInfinitePage(1);
  const browseControls = await ProductBrowseControls();

  return (
    <section>
      <header>
        <p className="dkit-label">Catalog</p>
        <h1 className="dkit-headline">Products</h1>
      </header>
      {browseControls}
      <ProductInfiniteListClient
        initialRows={first.rows}
        initialPagination={first.pagination}
      />
    </section>
  );
}
