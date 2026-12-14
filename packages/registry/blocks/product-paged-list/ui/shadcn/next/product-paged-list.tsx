import {
  formatProductPrice,
  getProductsPage,
  productImageUrl,
} from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";
import { ProductBrowseControls } from "@/components/dkit/products/browse-controls";
import { ProductRow } from "@/components/dkit/products/row";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

function pageHref(search: string, page: number) {
  const params = new URLSearchParams(search);
  params.set("page", String(page));
  return `?${params.toString()}`;
}

export async function ProductPagedList({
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
  if (sort) qs.set("sort", sort);
  const qsStr = qs.toString();
  const browseControls = await ProductBrowseControls({ categorySlug: category });

  return (
    <div className="container mx-auto px-6 py-16 sm:py-20">
      <div className="dkit-shell--narrow mx-auto">
      <header className="mb-10 border-b border-border pb-10">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Catalog
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Products
        </h1>
        <p className="mt-4 text-muted-foreground">Browse the collection.</p>
      </header>
      <div className="mb-8">{browseControls}</div>
      {products.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
          No published products yet.
        </p>
      ) : (
        <>
          <ul className="space-y-1">
            {products.map((product, i) => (
              <li key={product.id}>
                <ProductRow
                  href={hrefById[product.id]!}
                  title={product.title}
                  summary={product.summary}
                  priceText={formatProductPrice(product)}
                  imageUrl={productImageUrl(product)}
                  index={(page - 1) * pagination.limit + i}
                />
              </li>
            ))}
          </ul>
          {totalPages > 1 ? (
            <Pagination className="mt-10">
              <PaginationContent>
                {page > 1 ? (
                  <PaginationItem>
                    <PaginationPrevious href={pageHref(qsStr, page - 1)} />
                  </PaginationItem>
                ) : null}
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <PaginationItem key={p}>
                    <PaginationLink
                      href={pageHref(qsStr, p)}
                      isActive={p === page}
                    >
                      {p}
                    </PaginationLink>
                  </PaginationItem>
                ))}
                {page < totalPages ? (
                  <PaginationItem>
                    <PaginationNext href={pageHref(qsStr, page + 1)} />
                  </PaginationItem>
                ) : null}
              </PaginationContent>
            </Pagination>
          ) : null}
        </>
      )}
    </div>
    </div>
  );
}
