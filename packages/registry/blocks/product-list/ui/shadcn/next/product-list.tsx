import {
  getProducts,
  productImageUrl,
  formatProductPrice,
} from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";
import { ProductBrowseControls } from "@/components/dkit/products/browse-controls";
import { ProductRow } from "@/components/dkit/products/row";

export async function ProductList({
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
          Browse products.
        </p>
      </header>

      {browseControls}

      {products.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-muted/40 px-6 py-10 text-center text-muted-foreground">
          No published products yet.
        </p>
      ) : (
        <ul className="space-y-1">
          {products.map((product, i) => {
            const categoryName =
              product.category && typeof product.category === "object"
                ? product.category.title
                : null;
            return (
              <li key={product.id}>
                <ProductRow
                  href={hrefById[product.id]!}
                  title={product.title}
                  summary={product.summary}
                  priceText={formatProductPrice(product)}
                  imageUrl={productImageUrl(product)}
                  categoryName={categoryName}
                  index={i}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
    </div>
  );
}
