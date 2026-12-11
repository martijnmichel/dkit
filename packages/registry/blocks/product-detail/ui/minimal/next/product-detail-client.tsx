"use client";

import { useCallback, useEffect, useMemo, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  CartAddButton,
  cartInstalled,
} from "@/lib/dkit/products-cart-peers";
import {
  ProductDetailGallery,
  type ProductDetailVariantOption,
} from "./product-detail-gallery";

export type ProductDetailClientProps = {
  basePath: string;
  productId: string;
  title: string;
  summary?: string | null;
  body?: string | null;
  externalUrl?: string | null;
  categoryName?: string | null;
  priceText?: string | null;
  availabilityText?: string | null;
  images: string[];
  variants: ProductDetailVariantOption[];
};

function resolveInitialVariantId(
  variants: ProductDetailVariantOption[],
  fromUrl: string | null,
): string | null {
  if (fromUrl && variants.some((v) => v.id === fromUrl)) return fromUrl;
  return variants.find((v) => v.imageUrl)?.id ?? variants[0]?.id ?? null;
}

export function ProductDetailClient({
  basePath,
  productId,
  title,
  summary,
  body,
  externalUrl,
  categoryName,
  priceText,
  availabilityText,
  images,
  variants,
}: ProductDetailClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  const variantId = useMemo(
    () => resolveInitialVariantId(variants, searchParams.get("variant")),
    [variants, searchParams],
  );

  const selected = variants.find((v) => v.id === variantId);
  const displayPrice = selected?.priceText ?? priceText;

  const selectVariant = useCallback(
    (id: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("variant", id);
      const qs = params.toString();
      startTransition(() => {
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      });
    },
    [pathname, router, searchParams],
  );

  useEffect(() => {
    if (!variantId) return;
    if (searchParams.get("variant") === variantId) return;
    selectVariant(variantId);
  }, [variantId, searchParams, selectVariant]);

  return (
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
        .dkit-product-detail__actions {
          display: flex;
          gap: 0.75rem;
          flex-wrap: wrap;
          align-items: center;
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

      <ProductDetailGallery
        images={images}
        alt={title}
        variants={variants}
        variantId={variantId}
        onVariantChange={selectVariant}
      />

      <header>
        {categoryName ? (
          <p className="dkit-product-detail__meta">{categoryName}</p>
        ) : null}
        <h1>{title}</h1>
        {displayPrice ? (
          <p className="dkit-product-detail__price">{displayPrice}</p>
        ) : null}
        {variants.length === 0 && availabilityText ? (
          <p className="dkit-product-detail__meta">{availabilityText}</p>
        ) : null}
        {summary ? (
          <p className="dkit-product-detail__meta">{summary}</p>
        ) : null}
      </header>

      <div className="dkit-product-detail__actions">
        {cartInstalled ? (
          <CartAddButton productId={productId} variantId={variantId} />
        ) : externalUrl ? (
          <a href={externalUrl} target="_blank" rel="noopener noreferrer">
            View on external site ↗
          </a>
        ) : null}
        {cartInstalled && externalUrl ? (
          <a href={externalUrl} target="_blank" rel="noopener noreferrer">
            View on external site ↗
          </a>
        ) : null}
      </div>

      {body ? (
        <div
          className="dkit-prose"
          dangerouslySetInnerHTML={{ __html: body }}
        />
      ) : null}
    </article>
  );
}
