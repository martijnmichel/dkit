import {
  getFeaturedProducts,
  productImageUrl,
  formatProductPrice,
} from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";

export async function ProductCarouselRecommended({
  limit = 8,
  excludeId,
}: {
  limit?: number;
  excludeId?: string;
}) {
  const featured = await getFeaturedProducts({ limit });
  const filtered = excludeId
    ? featured.filter((p) => p.id !== excludeId)
    : featured;
  if (!filtered.length) return null;

  return (
    <section>
      <style>{`
        .dkit-recommended-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
          gap: 1rem;
        }
        .dkit-recommended-item {
          text-decoration: none;
          color: inherit;
          text-align: center;
        }
        .dkit-recommended-item img {
          width: 100%;
          aspect-ratio: 4 / 3;
          object-fit: cover;
          border-radius: 0.25rem;
        }
        .dkit-recommended-item__placeholder {
          width: 100%;
          aspect-ratio: 4 / 3;
          background: var(--dkit-muted-bg, #f5f5f5);
          border-radius: 0.25rem;
        }
      `}</style>
      <div style={{ textAlign: "center", marginBottom: "1rem" }}>
        <p className="dkit-label">Recommended</p>
        <h2>Featured products</h2>
      </div>
      <div className="dkit-recommended-grid">
        {await Promise.all(
          filtered.map(async (p) => {
            const img = productImageUrl(p);
            const href = await moduleHref("products", p.slug);
            return (
              <a key={p.id} href={href} className="dkit-recommended-item">
                {img ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={img} alt="" />
                ) : (
                  <div className="dkit-recommended-item__placeholder" />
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
          }),
        )}
      </div>
    </section>
  );
}
