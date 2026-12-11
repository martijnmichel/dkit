import {
  getProductBySlug,
  productImageUrl,
  productGalleryUrls,
  formatProductPrice,
} from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";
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
      <section>
        <h1>Product not found</h1>
        <p>
          <a href={basePath}>← Back to products</a>
        </p>
      </section>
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
      <article>
        <style>{`
          .dkit-product-detail__meta {
            font-size: 0.875rem;
            color: var(--dkit-muted, #555);
            margin: 0.5rem 0;
          }
          .dkit-product-detail__price {
            font-size: 1.25rem;
            font-weight: 600;
            color: var(--dkit-accent, #0F766E);
            margin: 1rem 0;
          }
          .dkit-product-detail__variants {
            list-style: none;
            padding: 0;
            display: flex;
            flex-wrap: wrap;
            gap: 0.5rem;
            margin: 1rem 0;
          }
          .dkit-product-detail__variant {
            padding: 0.25rem 0.75rem;
            border: 1px solid var(--dkit-border, #ddd);
            border-radius: 0.25rem;
            font-size: 0.875rem;
          }
          .dkit-product-detail__image {
            width: 100%;
            max-width: 640px;
            aspect-ratio: 16 / 9;
            object-fit: cover;
            margin: 1rem 0;
          }
          .dkit-product-detail__gallery {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
            gap: 0.75rem;
            max-width: 640px;
            margin: 0 0 1.5rem;
          }
          .dkit-product-detail__gallery img {
            width: 100%;
            aspect-ratio: 1;
            object-fit: cover;
          }
          .dkit-product-detail__actions {
            display: flex;
            gap: 0.75rem;
            flex-wrap: wrap;
            margin: 1rem 0;
          }
          .dkit-product-detail__actions a {
            padding: 0.5rem 1rem;
            border: 1px solid var(--dkit-border, #ddd);
            border-radius: 0.25rem;
            text-decoration: none;
            font-size: 0.875rem;
          }
        `}</style>

        <p>
          <a href={basePath}>← All products</a>
        </p>

        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className="dkit-product-detail__image"
            src={imageUrl}
            alt=""
          />
        ) : null}
        {galleryUrls.length > 0 ? (
          <div className="dkit-product-detail__gallery">
            {galleryUrls.map((url) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={url} src={url} alt="" />
            ))}
          </div>
        ) : null}

        <header>
          {categoryName ? (
            <p className="dkit-product-detail__meta">{categoryName}</p>
          ) : null}
          <h1>{product.title}</h1>
          {priceText ? (
            <p className="dkit-product-detail__price">{priceText}</p>
          ) : null}
          {product.summary ? (
            <p className="dkit-product-detail__meta">{product.summary}</p>
          ) : null}
        </header>

        {variants.length > 0 ? (
          <div>
            <h2 style={{ fontSize: "1rem" }}>Variants</h2>
            <ul className="dkit-product-detail__variants">
              {variants.map((v) => (
                <li key={v.id} className="dkit-product-detail__variant">
                  {v.label}
                  {v.price_label?.trim()
                    ? ` — ${v.price_label.trim()}`
                    : v.price != null
                      ? ` — $${Number(v.price).toFixed(2)}`
                      : ""}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="dkit-product-detail__actions">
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
            >
              View on external site ↗
            </a>
          ) : null}
          {cartInstalled && product.external_url ? (
            <a
              href={product.external_url}
              target="_blank"
              rel="noopener noreferrer"
            >
              View on external site ↗
            </a>
          ) : null}
        </div>

        {product.body ? (
          <div
            className="dkit-prose"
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
