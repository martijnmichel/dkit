import {
  getProducts,
  productImageUrl,
  formatProductPrice,
} from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";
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
    <section>
      <style>{`
        .dkit-product-list {
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .dkit-product-list > li {
          display: flex;
          gap: 1rem;
          padding: 1rem 0;
          border-bottom: 1px solid var(--dkit-border, #ddd);
        }
        .dkit-product-list > li:last-child {
          border-bottom: 0;
        }
        .dkit-product-list__thumb {
          flex: 0 0 auto;
          width: 4rem;
          height: 4rem;
          object-fit: cover;
        }
        .dkit-product-list__body {
          min-width: 0;
          flex: 1;
        }
        .dkit-product-list__title {
          margin: 0 0 0.25rem;
          font-size: 1.25rem;
        }
        .dkit-product-list__price {
          margin: 0.5rem 0 0;
          font-size: 0.875rem;
          font-weight: 600;
          color: var(--dkit-accent, #0F766E);
        }
        .dkit-product-list__summary {
          margin: 0.5rem 0 0;
          color: var(--dkit-muted, #555);
        }
        .dkit-product-list__category {
          margin: 0.25rem 0 0;
          font-size: 0.75rem;
          color: var(--dkit-muted, #888);
        }
      `}</style>

      <header>
        <p className="dkit-label">Catalog</p>
        <h1 className="dkit-headline">Products</h1>
      </header>

      {browseControls}

      {products.length === 0 ? (
        <p>No published products yet.</p>
      ) : (
        <ul className="dkit-product-list">
          {products.map((product) => {
            const imageUrl = productImageUrl(product);
            const priceText = formatProductPrice(product);
            const categoryName =
              product.category && typeof product.category === "object"
                ? product.category.title
                : null;
            return (
              <li key={product.id}>
                {imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    className="dkit-product-list__thumb"
                    src={imageUrl}
                    alt=""
                    width={64}
                    height={64}
                  />
                ) : null}
                <div className="dkit-product-list__body">
                  <h2 className="dkit-product-list__title">
                    <a href={hrefById[product.id]!}>{product.title}</a>
                  </h2>
                  {categoryName ? (
                    <p className="dkit-product-list__category">{categoryName}</p>
                  ) : null}
                  {priceText ? (
                    <p className="dkit-product-list__price">{priceText}</p>
                  ) : null}
                  {product.summary ? (
                    <p className="dkit-product-list__summary">
                      {product.summary}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
