import { loadProductInfinitePage } from "./product-infinite-list-actions";
import { ProductInfiniteListClient } from "./product-infinite-list-client";
import { ProductBrowseControls } from "@/components/dkit/products/browse-controls";

export async function ProductInfiniteList() {
  const first = await loadProductInfinitePage(1);

  const browseControls = await ProductBrowseControls();

  return (
    <div className="relative mx-auto max-w-2xl px-6 py-16 sm:py-20">
      <header className="mb-12 border-b border-border pb-10">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Catalog
        </p>
        <h1 className="text-4xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
          Products
        </h1>
        <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground">
          Browse the collection.
        </p>
      </header>
      <div className="mb-8">
        {browseControls}
      </div>
      <ProductInfiniteListClient
        initialRows={first.rows}
        initialPagination={first.pagination}
      />
    </div>
  );
}
