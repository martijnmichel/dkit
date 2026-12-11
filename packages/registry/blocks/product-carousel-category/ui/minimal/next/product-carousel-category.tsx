import {
  getProductsByCategory,
  productImageUrl,
  formatProductPrice,
  getProductBySlug,
  getProductById,
} from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";

export async function ProductCarouselCategory({
  productId,
  slug,
}: {
  productId?: string;
  slug?: string;
}) {
  const product = productId
    ? await getProductById(productId)
    : slug
      ? await getProductBySlug(slug)
      : null;

  if (!product) return null;

  const categorySlug =
    product.category && typeof product.category === "object"
      ? product.category.slug
      : null;

  if (!categorySlug) return null;

  const related = await getProductsByCategory(categorySlug, { limit: 12 });
  const filtered = related.filter((p) => p.id !== product.id);
  if (!filtered.length) return null;

  return (
    <section>
      <style>{`
        .dkit-product-carousel-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
          gap: 1rem;
        }
        .dkit-product-carousel-item {
          text-decoration: none;
          color: inherit;
        }
        .dkit-product-carousel-item img {
          width: 100%;
          aspect-ratio: 4 / 3;
          object-fit: cover;
          border-radius: 0.25rem;
        }
        .dkit-product-carousel-item__placeholder {
          width: 100%;
          aspect-ratio: 4 / 3;
          background: var(--dkit-muted-bg, #f5f5f5);
          border-radius: 0.25rem;
        }
      `}</style>
      <h2>More in this category</h2>
      <div className="dkit-product-carousel-grid">
        {filtered.map((p) => {
          const img = productImageUrl(p);
          return (
            <a key={p.id} className="dkit-product-carousel-item">
              {img ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={img} alt="" />
              ) : (
                <div className="dkit-product-carousel-item__placeholder" />
              )}
              <h3 style={{ margin: "0.5rem 0 0", fontSize: "0.875rem" }}>
                {p.title}
              </h3>
              {formatProductPrice(p) ? (
                <p
                  style={{
                    margin: "0.25rem 0 0",
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    color: "var(--dkit-accent, #0F766E)",
                  }}
                >
                  {formatProductPrice(p)}
                </p>
              ) : null}
            </a>
          );
        })}
      </div>
    </section>
  );
}
