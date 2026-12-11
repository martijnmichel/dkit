import { Suspense } from "react";
import {
  getProductBySlug,
  productMediaUrls,
  productVariantImageUrl,
  formatProductPrice,
  formatProductAvailability,
} from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";
import {
  ProductCarouselViewed,
  ProductViewedTracker,
} from "@/components/dkit/products/carousel-viewed";
import { ProductCarouselCategory } from "@/components/dkit/products/carousel-category";
import { ProductCarouselRecommended } from "@/components/dkit/products/carousel-recommended";
import { ProductDetailClient } from "./product-detail-client";

export async function ProductDetail({ slug }: { slug: string }) {
  const basePath = await moduleHref("products");
  const product = await getProductBySlug(slug);
  if (!product) {
    return (
      <section>
        <h1>Product not found</h1>
        <p>
          <a href={basePath}>← Back to products</a>
        </p>
      </section>
    );
  }

  const mediaUrls = productMediaUrls(product);
  const priceText = formatProductPrice(product);
  const availabilityText = formatProductAvailability(product);
  const categoryName =
    product.category && typeof product.category === "object"
      ? product.category.title
      : null;
  const categorySlug =
    product.category && typeof product.category === "object"
      ? product.category.slug
      : null;
  const variants = product.variants ?? [];

  const categoryCarousel = categorySlug
    ? await ProductCarouselCategory({
        productId: product.id,
        slug: product.slug,
      })
    : null;
  const recommendedCarousel = await ProductCarouselRecommended({
    excludeId: product.id,
  });

  const variantOptions = variants.map((v) => ({
    id: v.id,
    label: v.price_label?.trim()
      ? `${v.label} — ${v.price_label.trim()}`
      : v.price != null
        ? `${v.label} — $${Number(v.price).toFixed(2)}`
        : v.label,
    imageUrl: productVariantImageUrl(v),
    availabilityLabel: formatProductAvailability(product, v),
    priceText: formatProductPrice(product, { variant: v }),
  }));

  return (
    <>
      <ProductViewedTracker productId={product.id} />
      <Suspense fallback={<article><p>Loading product…</p></article>}>
        <ProductDetailClient
          basePath={basePath}
          productId={product.id}
          title={product.title}
          summary={product.summary}
          body={product.body}
          externalUrl={product.external_url}
          categoryName={categoryName}
          priceText={priceText}
          availabilityText={availabilityText}
          images={mediaUrls}
          variants={variantOptions}
        />
      </Suspense>

      {categoryCarousel}
      {recommendedCarousel}
      <ProductCarouselViewed excludeId={product.id} />
    </>
  );
}
