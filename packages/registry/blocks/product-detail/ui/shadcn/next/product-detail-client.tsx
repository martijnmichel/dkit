"use client";

import { useCallback, useEffect, useMemo, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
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
  featured?: boolean | null;
  categoryName?: string | null;
  /** Product-level price when no variant (or fallback). */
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
  featured,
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

  // Ensure shareable ?variant= is present when variants exist.
  useEffect(() => {
    if (!variantId) return;
    if (searchParams.get("variant") === variantId) return;
    selectVariant(variantId);
  }, [variantId, searchParams, selectVariant]);

  return (
    <article className="container mx-auto px-6 py-16 sm:py-20">
      <div className="dkit-shell--narrow mx-auto">
        <a
          href={basePath}
          className={cn(buttonVariants({ variant: "ghost" }), "mb-10")}
        >
          ← All products
        </a>

        <ProductDetailGallery
          images={images}
          alt={title}
          variants={variants}
          variantId={variantId}
          onVariantChange={selectVariant}
        />

        <header className="border-b border-border pb-10">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {categoryName ? (
              <Badge variant="outline">{categoryName}</Badge>
            ) : null}
            {featured ? <Badge variant="default">Featured</Badge> : null}
            {variants.length === 0 && availabilityText ? (
              <Badge variant="secondary">{availabilityText}</Badge>
            ) : null}
          </div>
          <h1 className="font-heading text-4xl font-semibold leading-[1.15] tracking-tight text-foreground sm:text-5xl">
            {title}
          </h1>
          {displayPrice ? (
            <p className="mt-4 text-lg font-medium text-primary">
              {displayPrice}
            </p>
          ) : null}
          {summary ? (
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              {summary}
            </p>
          ) : null}
        </header>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          {cartInstalled ? (
            <CartAddButton productId={productId} variantId={variantId} />
          ) : externalUrl ? (
            <a
              href={externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants())}
            >
              View on external site ↗
            </a>
          ) : null}
          {cartInstalled && externalUrl ? (
            <a
              href={externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              View on external site ↗
            </a>
          ) : null}
        </div>

        {body ? (
          <div
            className="dkit-prose mt-10"
            dangerouslySetInnerHTML={{ __html: body }}
          />
        ) : null}
      </div>
    </article>
  );
}
