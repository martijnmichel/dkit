import {
  formatProductPrice,
  getProductsPage,
  productImageUrl,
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

function PageLink({
  page,
  current,
  search,
}: {
  page: number;
  current: number;
  search: string;
}) {
  const params = new URLSearchParams(search);
  params.set("page", String(page));
  const isCurrent = page === current;
  const browseControls = await ProductBrowseControls();

  return (
    <a
      href={`?${params.toString()}`}
      aria-current={isCurrent ? "page" : undefined}
      className={`inline-flex h-9 min-w-9 items-center justify-center rounded-md px-3 text-sm font-medium transition-colors ${
        isCurrent
          ? "bg-primary text-primary-foreground"
          : "border border-border bg-background text-foreground hover:bg-muted"
      }`}
    >
      {page}
    </a>
  );
}

export async function ProductPagedListCards({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = (await searchParams) ?? {};
  const search = typeof sp.search === "string" ? sp.search : undefined;
  const category = typeof sp.category === "string" ? sp.category : undefined;
  const sort =
    typeof sp.sort === "string"
      ? (sp.sort as "manual" | "title" | "price_asc" | "price_desc" | "newest")
      : undefined;
  const page = typeof sp.page === "string" ? Math.max(1, Number(sp.page) || 1) : 1;

  const result = await getProductsPage({ search, category, sort, page });
  const { data: products, pagination } = result;
  const totalPages = Math.max(1, Math.ceil(pagination.total / pagination.limit));

  const hrefById = Object.fromEntries(
    await Promise.all(
      products.map(
        async (p) =>
          [p.id, await moduleHref("products", p.slug)] as const,
      ),
    ),
  );

  const qs = new URLSearchParams();
  if (search) qs.set("search", search);
  if (category) qs.set("category", category);
  if (sort) qs.set("sort", sort);
  const qsStr = qs.toString();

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
      {products.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
          No published products yet.
        </p>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            {products.map((product) => {
              const imageUrl = productImageUrl(product);
              const price = formatProductPrice(product);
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
                      {price ? (
                        <Badge variant="secondary" className="mb-1 w-fit">
                          {price}
                        </Badge>
                      ) : null}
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
          {totalPages > 1 ? (
            <nav
              aria-label="Pagination"
              className="mt-10 flex items-center justify-center gap-2"
            >
              {page > 1 ? (
                <a
                  href={`?${(() => { const p = new URLSearchParams(qsStr); p.set("page", String(page - 1)); return p.toString(); })()}`}
                  className="inline-flex h-9 items-center rounded-md border border-border bg-background px-3 text-sm font-medium text-foreground hover:bg-muted"
                >
                  ← Prev
                </a>
              ) : null}
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <PageLink key={p} page={p} current={page} search={qsStr} />
              ))}
              {page < totalPages ? (
                <a
                  href={`?${(() => { const p = new URLSearchParams(qsStr); p.set("page", String(page + 1)); return p.toString(); })()}`}
                  className="inline-flex h-9 items-center rounded-md border border-border bg-background px-3 text-sm font-medium text-foreground hover:bg-muted"
                >
                  Next →
                </a>
              ) : null}
            </nav>
          ) : null}
        </>
      )}
    </div>
  );
}
