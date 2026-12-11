import {
  getFeaturedProducts,
  productImageUrl,
  formatProductPrice,
} from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";
import { ProductCarouselRecommendedClient, type ProductSlide } from "./product-carousel-recommended-client";

export async function ProductCarouselRecommended({
  limit = 8,
  excludeId,
  eyebrow = "Recommended",
  title = "Featured products",
}: {
  limit?: number;
  /** One id or many — cart page excludes every line product. */
  excludeId?: string | string[];
  eyebrow?: string;
  title?: string;
}) {
  const featured = await getFeaturedProducts({ limit });
  const excluded = new Set(
    (Array.isArray(excludeId) ? excludeId : excludeId ? [excludeId] : []).filter(
      Boolean,
    ),
  );
  const filtered = excluded.size
    ? featured.filter((p) => !excluded.has(p.id))
    : featured;
  if (!filtered.length) return null;

  const slides: ProductSlide[] = await Promise.all(
    filtered.map(async (p) => ({
      id: p.id,
      title: p.title,
      href: await moduleHref("products", p.slug),
      summary: p.summary,
      priceText: formatProductPrice(p),
      imageUrl: productImageUrl(p),
    })),
  );

  return (
    <ProductCarouselRecommendedClient
      slides={slides}
      eyebrow={eyebrow}
      title={title}
    />
  );
}
