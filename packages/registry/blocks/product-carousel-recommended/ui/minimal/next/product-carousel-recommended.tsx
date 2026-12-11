import {
  getFeaturedProducts,
  productImageUrl,
  formatProductPrice,
} from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";
import {
  ProductCarouselRecommendedClient,
  type ProductSlide,
} from "./product-carousel-recommended-client";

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

  return <ProductCarouselRecommendedClient slides={slides} />;
}
