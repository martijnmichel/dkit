import {
  formatProductPrice,
  getProductsPage,
  productImageUrl,
} from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";
import { ProductBrowseControls } from "@/components/dkit/products/browse-controls";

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

  const browseControls = await ProductBrowseControls();

  return (
    <div className="dkit-stack">
      <header>
        <p className="dkit-label">Catalog</p>
        <h1>Products</h1>
        <p>Browse the collection in a card grid.</p>
      </header>
      {browseControls}
      {products.length === 0 ? (
        <p>No published products yet.</p>
      ) : (
        <>
          <div className="dkit-grid">
            {products.map((product) => {
              const imageUrl = productImageUrl(product);
              const price = formatProductPrice(product);
              return (
                <a key={product.id} href={hrefById[product.id]!} className="dkit-card-link">
                  <div className="dkit-card">
                    {imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={imageUrl} alt="" />
                    ) : (
                      <div className="dkit-card__placeholder" />
                    )}
                    <div className="dkit-card__body">
                      {price ? <span className="dkit-label">{price}</span> : null}
                      <h2>{product.title}</h2>
                      {product.summary ? <p>{product.summary}</p> : null}
                      <span className="dkit-link">View product →</span>
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
          {totalPages > 1 ? (
            <nav aria-label="Pagination">
              {page > 1 ? (
                <a href={`?${(() => { const p = new URLSearchParams(qsStr); p.set("page", String(page - 1)); return p.toString(); })()}`}>
                  ← Prev
                </a>
              ) : null}
              {" "}
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <a
                  key={p}
                  href={`?${(() => { const q = new URLSearchParams(qsStr); q.set("page", String(p)); return q.toString(); })()}`}
                  aria-current={p === page ? "page" : undefined}
                  style={p === page ? { fontWeight: "bold" } : undefined}
                >
                  {p}
                </a>
              ))}
              {" "}
              {page < totalPages ? (
                <a href={`?${(() => { const p = new URLSearchParams(qsStr); p.set("page", String(page + 1)); return p.toString(); })()}`}>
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
