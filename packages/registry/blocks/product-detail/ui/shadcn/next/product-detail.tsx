import { Suspense } from "react";
import {
  getProductBySlug,
  productMediaUrls,
  productVariantImageUrl,
  formatProductPrice,
  formatProductAvailability,
} from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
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
      <div className="container mx-auto px-6 py-20 text-center text-muted-foreground">
        <div className="dkit-shell--narrow mx-auto">
          <p className="font-heading text-2xl font-semibold text-foreground">
            Product not found
          </p>
          <a
            href={basePath}
            className={cn(buttonVariants({ variant: "link" }), "mt-4")}
          >
            ← Back to products
          </a>
        </div>
      </div>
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
      <Suspense
        fallback={
          <article className="container mx-auto px-6 py-16 sm:py-20">
            <div className="dkit-shell--narrow mx-auto">
              <p className="text-muted-foreground">Loading product…</p>
            </div>
          </article>
        }
      >
        <ProductDetailClient
          basePath={basePath}
          productId={product.id}
          title={product.title}
          summary={product.summary}
          body={product.body}
          externalUrl={product.external_url}
          featured={product.featured}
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
