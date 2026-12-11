import { loadProductInfiniteCardPage } from "./product-infinite-list-cards-actions";
import { ProductInfiniteListCardsClient } from "./product-infinite-list-cards-client";
import { ProductBrowseControls } from "@/components/dkit/products/browse-controls";

export async function ProductInfiniteListCards() {
  const first = await loadProductInfiniteCardPage(1);

  const browseControls = await ProductBrowseControls();

  return (
    <div className="dkit-stack">
      <header>
        <p className="dkit-label">Catalog</p>
        <h1>Products</h1>
        <p>Browse the collection in a card grid.</p>
      </header>
      {browseControls}
      <ProductInfiniteListCardsClient
        initialRows={first.rows}
        initialPagination={first.pagination}
      />
    </div>
  );
}
