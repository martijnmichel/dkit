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
    <div className="relative container mx-auto px-6 py-16 sm:py-20">
      <div className="dkit-shell--narrow mx-auto">
      <header className="mb-12 border-b border-border pb-10">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Catalog
        </p>
        <h1 className="font-heading text-4xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
          Products
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          Browse the collection.
        </p>
      </header>
      <div className="mb-8">{browseControls}</div>
      <ProductInfiniteListClient
        key={categorySlug ?? "all"}
        initialRows={first.rows}
        initialPagination={first.pagination}
        filters={filters}
      />
    </div>
    </div>
  );
}
