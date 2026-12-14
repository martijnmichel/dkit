import {
  getProducts,
  productImageUrl,
  formatProductPrice,
} from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";
import { ProductBrowseControls } from "@/components/dkit/products/browse-controls";
import { ProductCard } from "@/components/dkit/products/card";

export async function ProductListCards({
  searchParams,
  categorySlug,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
  categorySlug?: string;
}) {
  const sp = (await searchParams) ?? {};
  const search = typeof sp.search === "string" ? sp.search : undefined;
  const category = categorySlug;
  const sort =
    typeof sp.sort === "string"
      ? (sp.sort as
          | "manual"
          | "title"
          | "price_asc"
          | "price_desc"
          | "newest")
      : undefined;

  const products = await getProducts({ search, category, sort });
  const hrefById = Object.fromEntries(
    await Promise.all(
      products.map(
        async (product) =>
          [product.id, await moduleHref("products", product.slug)] as const,
      ),
    ),
  );

  const browseControls = await ProductBrowseControls({ categorySlug: category });

  return (
    <div className="container mx-auto px-6 py-16 sm:py-20">
      <header className="mb-12 dkit-shell--narrow mx-auto">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Catalog
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Products
        </h1>
        <p className="mt-4 text-muted-foreground">
          Browse products in a card grid.
        </p>
      </header>

      <div className="mb-10">{browseControls}</div>

      {products.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
          No published products yet.
        </p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => {
            const categoryName =
              product.category && typeof product.category === "object"
                ? product.category.title
                : null;
            return (
              <ProductCard
                key={product.id}
                href={hrefById[product.id]!}
                title={product.title}
                summary={product.summary}
                priceText={formatProductPrice(product)}
                imageUrl={productImageUrl(product)}
                categoryName={categoryName}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
