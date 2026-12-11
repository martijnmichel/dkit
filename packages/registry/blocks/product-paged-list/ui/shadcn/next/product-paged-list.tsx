import {
  formatProductPrice,
  getProductsPage,
  productImageUrl,
} from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";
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

export async function ProductPagedList({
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
    <div className="mx-auto max-w-2xl px-6 py-16 sm:py-20">
      <header className="mb-10 border-b border-border pb-10">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Catalog
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Products
        </h1>
        <p className="mt-4 text-muted-foreground">Browse the collection.</p>
      </header>
      <div className="mb-8">
        {browseControls}
      </div>
      {products.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
          No published products yet.
        </p>
      ) : (
        <>
          <ul className="space-y-1">
            {products.map((product, i) => {
              const imageUrl = productImageUrl(product);
              const price = formatProductPrice(product);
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
                        {String((page - 1) * pagination.limit + i + 1).padStart(2, "0")}
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block text-xl font-medium tracking-tight text-foreground transition-colors group-hover:text-primary">
                        {product.title}
                      </span>
                      {product.summary ? (
                        <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">
                          {product.summary}
                        </span>
                      ) : null}
                      {price ? (
                        <span className="mt-2 block text-xs font-medium text-primary">
                          {price}
                        </span>
                      ) : null}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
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
