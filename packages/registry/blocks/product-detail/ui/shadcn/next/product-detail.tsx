import {
  getProductBySlug,
  productImageUrl,
  productGalleryUrls,
  formatProductPrice,
} from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  CartAddButton,
  cartInstalled,
} from "@/lib/dkit/products-cart-peers";
import {
  ProductCarouselViewed,
  ProductViewedTracker,
} from "@/components/dkit/products/carousel-viewed";
import { ProductCarouselCategory } from "@/components/dkit/products/carousel-category";
import { ProductCarouselRecommended } from "@/components/dkit/products/carousel-recommended";

export async function ProductDetail({ slug }: { slug: string }) {
  const basePath = await moduleHref("products");
  const product = await getProductBySlug(slug);
  if (!product) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-20 text-center text-muted-foreground">
        <p className="text-2xl font-semibold text-foreground">
          Product not found
        </p>
        <a
          href={basePath}
          className={cn(buttonVariants({ variant: "link" }), "mt-4")}
        >
          ← Back to products
        </a>
      </div>
    );
  }

  const imageUrl = productImageUrl(product);
  const galleryUrls = productGalleryUrls(product);
  const priceText = formatProductPrice(product);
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
    ? await ProductCarouselCategory({ productId: product.id, slug: product.slug })
    : null;
  const recommendedCarousel = await ProductCarouselRecommended({
    excludeId: product.id,
  });

  return (
    <>
      <ProductViewedTracker productId={product.id} />
      <article className="mx-auto max-w-2xl px-6 py-16 sm:py-20">
        <a
          href={basePath}
          className={cn(buttonVariants({ variant: "ghost" }), "mb-10")}
        >
          ← All products
        </a>

        {imageUrl || galleryUrls.length > 0 ? (
          <div className="mb-10 space-y-3">
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl}
                alt=""
                className="aspect-[16/9] w-full rounded-xl object-cover ring-1 ring-border"
              />
            ) : null}
            {galleryUrls.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {galleryUrls.map((url) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={url}
                    src={url}
                    alt=""
                    className="aspect-square w-full rounded-lg object-cover ring-1 ring-border"
                  />
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        <header className="border-b border-border pb-10">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {categoryName ? (
              <Badge variant="outline">{categoryName}</Badge>
            ) : null}
            {product.featured ? (
              <Badge variant="default">Featured</Badge>
            ) : null}
          </div>
          <h1 className="text-4xl font-semibold leading-[1.15] tracking-tight text-foreground sm:text-5xl">
            {product.title}
          </h1>
          {priceText ? (
            <p className="mt-4 text-lg font-medium text-primary">{priceText}</p>
          ) : null}
          {product.summary ? (
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              {product.summary}
            </p>
          ) : null}
        </header>

        {variants.length > 0 ? (
          <div className="mt-8 border-b border-border pb-8">
            <h2 className="mb-3 text-sm font-medium text-foreground">
              Variants
            </h2>
            <div className="flex flex-wrap gap-2">
              {variants.map((v) => (
                <Badge key={v.id} variant="secondary">
                  {v.label}
                  {v.price_label?.trim()
                    ? ` — ${v.price_label.trim()}`
                    : v.price != null
                      ? ` — $${Number(v.price).toFixed(2)}`
                      : ""}
                </Badge>
              ))}
            </div>
          </div>
        ) : null}

        <div className="mt-8 flex flex-wrap gap-3">
          {cartInstalled ? (
            <CartAddButton
              productId={product.id}
              variants={variants.map((v) => ({ id: v.id, label: v.label }))}
            />
          ) : product.external_url ? (
            <a
              href={product.external_url}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants())}
            >
              View on external site ↗
            </a>
          ) : null}
          {cartInstalled && product.external_url ? (
            <a
              href={product.external_url}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              View on external site ↗
            </a>
          ) : null}
        </div>

        {product.body ? (
          <div
            className="dkit-prose mt-10"
            dangerouslySetInnerHTML={{ __html: product.body }}
          />
        ) : null}
      </article>

      {categoryCarousel}
      {recommendedCarousel}
      <ProductCarouselViewed excludeId={product.id} />
    </>
  );
}
