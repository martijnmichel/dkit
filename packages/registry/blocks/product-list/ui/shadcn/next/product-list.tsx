import {
  getProducts,
  productImageUrl,
  formatProductPrice,
} from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";
import { Badge } from "@/components/ui/badge";
import { ProductBrowseControls } from "@/components/dkit/products/browse-controls";

export async function ProductList({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  const search =
    typeof searchParams?.search === "string" ? searchParams.search : undefined;
  const category =
    typeof searchParams?.category === "string"
      ? searchParams.category
      : undefined;
  const sort =
    typeof searchParams?.sort === "string"
      ? (searchParams.sort as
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
            const imageUrl = productImageUrl(product);
            const priceText = formatProductPrice(product);
            const categoryName =
              product.category && typeof product.category === "object"
                ? product.category.title
                : null;
            return (
              <li key={product.id}>
                <a
                  href={hrefById[product.id]!}
                  className="group flex gap-5 rounded-xl px-4 py-5 transition-colors hover:bg-muted/60"
                >
                  {imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageUrl}
                      alt=""
                      className="mt-0.5 h-16 w-16 shrink-0 rounded-lg object-cover ring-1 ring-border"
                    />
                  ) : (
                    <span className="mt-1 w-8 shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block text-xl font-medium tracking-tight text-foreground transition-colors group-hover:text-primary">
                      {product.title}
                    </span>
                    {product.summary ? (
                      <span className="mt-2 block text-sm leading-relaxed text-muted-foreground">
                        {product.summary}
                      </span>
                    ) : null}
                    <span className="mt-3 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      {categoryName ? (
                        <Badge variant="outline">{categoryName}</Badge>
                      ) : null}
                      {priceText ? (
                        <Badge variant="secondary">{priceText}</Badge>
                      ) : null}
                      <span className="ml-auto text-primary opacity-0 transition group-hover:opacity-100">
                        View product →
                      </span>
                    </span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
