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
        key={categorySlug ?? "all"}
        initialRows={first.rows}
        initialPagination={first.pagination}
        loadPage={(page) => loadProductInfiniteCardPage(page, filters)}
      />
    </div>
  );
}
