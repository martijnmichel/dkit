import {
  getProducts,
  productImageUrl,
  formatProductPrice,
} from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";
import { ProductBrowseControls } from "@/components/dkit/products/browse-controls";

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
    <section>
      <style>{`
        .dkit-product-cards {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
          gap: 1.5rem;
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .dkit-product-card {
          border: 1px solid var(--dkit-border, #ddd);
          border-radius: 0.5rem;
          overflow: hidden;
          display: flex;
          flex-direction: column;
        }
        .dkit-product-card img {
          width: 100%;
          aspect-ratio: 16 / 10;
          object-fit: cover;
        }
        .dkit-product-card__placeholder {
          width: 100%;
          aspect-ratio: 16 / 10;
          background: var(--dkit-muted-bg, #f5f5f5);
        }
        .dkit-product-card__body {
          padding: 1rem;
          flex: 1;
          display: flex;
          flex-direction: column;
        }
        .dkit-product-card__title {
          margin: 0 0 0.25rem;
          font-size: 1.125rem;
        }
        .dkit-product-card__price {
          font-size: 0.875rem;
          font-weight: 600;
          color: var(--dkit-accent, #0F766E);
          margin: 0.25rem 0;
        }
        .dkit-product-card__summary {
          color: var(--dkit-muted, #555);
          font-size: 0.875rem;
          margin: 0.5rem 0 0;
          flex: 1;
        }
        .dkit-product-card__link {
          margin-top: 0.75rem;
          font-size: 0.875rem;
          font-weight: 500;
          color: var(--dkit-accent, #0F766E);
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
        <ul className="dkit-product-cards">
          {products.map((product) => {
            const imageUrl = productImageUrl(product);
            const priceText = formatProductPrice(product);
            return (
              <li key={product.id} className="dkit-product-card">
                <a href={hrefById[product.id]!}>
                  {imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={imageUrl} alt="" />
                  ) : (
                    <div className="dkit-product-card__placeholder" />
                  )}
                </a>
                <div className="dkit-product-card__body">
                  <h2 className="dkit-product-card__title">
                    <a href={hrefById[product.id]!}>{product.title}</a>
                  </h2>
                  {priceText ? (
                    <p className="dkit-product-card__price">{priceText}</p>
                  ) : null}
                  {product.summary ? (
                    <p className="dkit-product-card__summary">
                      {product.summary}
                    </p>
                  ) : null}
                  <p className="dkit-product-card__link">
                    <a href={hrefById[product.id]!}>View product →</a>
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
