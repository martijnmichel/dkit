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
    <section>
      <style>{`
        .dkit-product-list {
          list-style: none;
          margin: 0;
          padding: 0;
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
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
