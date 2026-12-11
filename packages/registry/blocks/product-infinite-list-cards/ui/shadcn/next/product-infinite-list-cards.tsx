import { loadProductInfiniteCardPage } from "./product-infinite-list-cards-actions";
import { ProductInfiniteListCardsClient } from "./product-infinite-list-cards-client";
import { ProductBrowseControls } from "@/components/dkit/products/browse-controls";

export async function ProductInfiniteListCards() {
  const first = await loadProductInfiniteCardPage(1);

  const browseControls = await ProductBrowseControls();

  return (
    <div className="mx-auto max-w-5xl px-6 py-16 sm:py-20">
      <header className="mb-8 max-w-xl">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Catalog
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Products
        </h1>
        <p className="mt-4 text-muted-foreground">
          Browse the collection in a card grid.
        </p>
      </header>
      <div className="mb-10">{browseControls}</div>
      <ProductInfiniteListCardsClient
        initialRows={first.rows}
        initialPagination={first.pagination}
      />
    </div>
  );
}
