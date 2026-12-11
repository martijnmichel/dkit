import { loadProductInfinitePage } from "./product-infinite-list-actions";
import { ProductInfiniteListClient } from "./product-infinite-list-client";
import { ProductBrowseControls } from "@/components/dkit/products/browse-controls";

export async function ProductInfiniteList({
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
  const first = await loadProductInfinitePage(1, filters);
  const browseControls = await ProductBrowseControls({ categorySlug });

  return (
    <section>
      <header>
        <p className="dkit-label">Catalog</p>
        <h1 className="dkit-headline">Products</h1>
      </header>
      {browseControls}
      <ProductInfiniteListClient
        key={categorySlug ?? "all"}
        initialRows={first.rows}
        initialPagination={first.pagination}
        loadPage={(page) => loadProductInfinitePage(page, filters)}
      />
    </section>
  );
}
