import {
  getProducts,
  productImageUrl,
  formatProductPrice,
} from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ProductBrowseControls } from "@/components/dkit/products/browse-controls";
import { ProductCategoriesRail } from "@/components/dkit/products/categories-rail";

export async function ProductListCards({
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
    <div className="mx-auto max-w-5xl px-6 py-16 sm:py-20">
      <header className="mb-12 max-w-xl">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Catalog
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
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
            const imageUrl = productImageUrl(product);
            const priceText = formatProductPrice(product);
            const categoryName =
              product.category && typeof product.category === "object"
                ? product.category.title
                : null;
            return (
              <a
                key={product.id}
                href={hrefById[product.id]!}
                className="group block h-full no-underline transition hover:-translate-y-0.5"
              >
                <Card className="h-full overflow-hidden pt-0 shadow-sm transition group-hover:border-primary/40 group-hover:shadow-md">
                  {imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageUrl}
                      alt=""
                      className="aspect-[16/10] w-full object-cover"
                    />
                  ) : (
                    <div className="aspect-[16/10] w-full bg-muted" />
                  )}
                  <CardHeader>
                    <div className="mb-1 flex flex-wrap items-center gap-1">
                      {categoryName ? (
                        <Badge variant="outline" className="text-[10px]">
                          {categoryName}
                        </Badge>
                      ) : null}
                      {priceText ? (
                        <Badge variant="secondary">{priceText}</Badge>
                      ) : null}
                    </div>
                    <CardTitle className="text-xl transition-colors group-hover:text-primary">
                      {product.title}
                    </CardTitle>
                  </CardHeader>
                  {product.summary ? (
                    <CardContent className="flex-1">
                      <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                        {product.summary}
                      </p>
                    </CardContent>
                  ) : (
                    <div className="flex-1" />
                  )}
                  <CardFooter className="mt-auto">
                    <span className="text-sm font-medium text-primary">
                      View product →
                    </span>
                  </CardFooter>
                </Card>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
