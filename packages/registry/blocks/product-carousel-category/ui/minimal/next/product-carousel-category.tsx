import {
  getProductsByCategory,
  productImageUrl,
  formatProductPrice,
  getProductBySlug,
  getProductById,
} from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";
import {
  ProductCarouselCategoryClient,
  type ProductSlide,
} from "./product-carousel-category-client";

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

  return <ProductCarouselCategoryClient slides={slides} />;
}
