import {
  getProducts,
  productImageUrl,
  formatProductPrice,
} from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";
import { ProductBrowseControls } from "@/components/dkit/products/browse-controls";
import { ProductCard } from "@/components/dkit/products/card";

export async function ProductListCards({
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
        .dkit-product-cards {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
          gap: 1.5rem;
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
        <ul className="dkit-product-cards">
          {products.map((product) => (
            <li key={product.id}>
              <ProductCard
                href={hrefById[product.id]!}
                title={product.title}
                summary={product.summary}
                priceText={formatProductPrice(product)}
                imageUrl={productImageUrl(product)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
