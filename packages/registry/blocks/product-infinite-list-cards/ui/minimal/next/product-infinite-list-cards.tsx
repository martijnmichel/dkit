import { loadProductInfiniteCardPage } from "./product-infinite-list-cards-actions";
import { ProductInfiniteListCardsClient } from "./product-infinite-list-cards-client";
import { ProductBrowseControls } from "@/components/dkit/products/browse-controls";

export async function ProductInfiniteListCards({
  searchParams,
  categorySlug,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
  categorySlug?: string;
} = {}) {
  const sp = (await searchParams) ?? {};
  const search = typeof sp.search === "string" ? sp.search : undefined;
  const sort =
    typeof sp.sort === "string"
      ? (sp.sort as "manual" | "title" | "price_asc" | "price_desc" | "newest")
      : undefined;
  const filters = { category: categorySlug, search, sort };
  const first = await loadProductInfiniteCardPage(1, filters);
  const browseControls = await ProductBrowseControls({ categorySlug });

  return (
    <div className="dkit-stack">
      <header>
        <p className="dkit-label">Catalog</p>
        <h1>Products</h1>
        <p>Browse the collection in a card grid.</p>
      </header>
      {browseControls}
      <ProductInfiniteListCardsClient
        key={categorySlug ?? "all"}
        initialRows={first.rows}
        initialPagination={first.pagination}
        loadPage={(page) => loadProductInfiniteCardPage(page, filters)}
      />
    </div>
  );
}
