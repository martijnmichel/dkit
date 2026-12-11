"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { TransformComponent, TransformWrapper } from "react-zoom-pan-pinch";

export type ProductDetailVariantOption = {
  id: string;
  label: string;
  imageUrl?: string | null;
  availabilityLabel?: string | null;
  priceText?: string | null;
};

export function ProductDetailGallery({
  images,
  alt = "",
  variants = [],
  variantId: variantIdProp,
  onVariantChange,
}: {
  images: string[];
  alt?: string;
  variants?: ProductDetailVariantOption[];
  variantId?: string | null;
  onVariantChange?: (id: string) => void;
}) {
  const labelId = useId();
  const uncontrolledDefault =
    variants.find((v) => v.imageUrl)?.id ?? variants[0]?.id ?? null;
  const [uncontrolledId, setUncontrolledId] = useState<string | null>(
    uncontrolledDefault,
  );
  const controlled = variantIdProp !== undefined;
  const variantId = controlled ? variantIdProp : uncontrolledId;
  const setVariantId = (id: string) => {
    if (!controlled) setUncontrolledId(id);
    onVariantChange?.(id);
  };
  const selected = variants.find((v) => v.id === variantId);
  const displayImages = useMemo(() => {
    const out: string[] = [];
    if (selected?.imageUrl) out.push(selected.imageUrl);
    for (const url of images) {
      if (!out.includes(url)) out.push(url);
    }
    return out;
  }, [images, selected?.imageUrl]);

  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setIndex(0);
  }, [variantId]);

  const multi = displayImages.length > 1;
  const current = displayImages[index] ?? displayImages[0];

  const go = (delta: number) => {
    if (!multi) return;
    setIndex((i) => (i + delta + displayImages.length) % displayImages.length);
  };

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key === "ArrowLeft") go(-1);
      if (event.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, displayImages.length]);

  if (!displayImages.length) return null;

  return (
    <div className="dkit-product-gallery">
      <style>{`
        .dkit-product-gallery {
          margin: 0 0 1.5rem;
          max-width: 40rem;
        }
        .dkit-product-gallery__stage {
          position: relative;
          width: 100%;
          border: 1px solid var(--dkit-border, #ddd);
        }
        .dkit-product-gallery__main {
          display: block;
          width: 100%;
          padding: 0;
          border: 0;
          background: transparent;
          cursor: zoom-in;
        }
        .dkit-product-gallery__main img {
          display: block;
          width: 100%;
          aspect-ratio: 4 / 3;
          object-fit: cover;
        }
        .dkit-product-gallery__nav {
          position: absolute;
          top: 50%;
          transform: translateY(-50%);
          z-index: 2;
          width: 2.25rem;
          height: 2.25rem;
          border: 1px solid var(--dkit-border, #ddd);
          border-radius: 999px;
          background: var(--dkit-bg, #fff);
          cursor: pointer;
        }
        .dkit-product-gallery__nav--prev { left: 0.5rem; }
        .dkit-product-gallery__nav--next { right: 0.5rem; }
        .dkit-product-gallery__thumbs {
          display: flex;
          gap: 0.5rem;
          margin: 0.75rem -0.25rem 0;
          padding: 0.25rem;
          overflow-x: auto;
        }
        .dkit-product-gallery__thumb {
          flex: 0 0 auto;
          width: 4rem;
          height: 4rem;
          padding: 0;
          border: 2px solid transparent;
          border-radius: 0.375rem;
          background: transparent;
          cursor: pointer;
          overflow: hidden;
        }
        .dkit-product-gallery__thumb[aria-selected="true"] {
          border-color: var(--dkit-accent, #0F766E);
        }
        .dkit-product-gallery__thumb:focus-visible {
          outline: 2px solid var(--dkit-accent, #0F766E);
          outline-offset: 2px;
        }
        .dkit-product-gallery__thumb img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          border-radius: 0.25rem;
        }
        .dkit-product-gallery__overlay {
          position: fixed;
          inset: 0;
          z-index: 50;
          display: flex;
          flex-direction: column;
          background: rgba(0, 0, 0, 0.94);
        }
        .dkit-product-gallery__lightbox-stage {
          position: relative;
          flex: 1;
          min-height: 0;
        }
        .dkit-product-gallery__lightbox-stage img {
          display: block;
          max-width: 100%;
          max-height: 100%;
          object-fit: contain;
          user-select: none;
          -webkit-user-drag: none;
        }
        .dkit-product-gallery__close {
          position: absolute;
          top: 1rem;
          right: 1rem;
          z-index: 3;
          width: 2.5rem;
          height: 2.5rem;
          border: 1px solid rgba(255, 255, 255, 0.25);
          border-radius: 999px;
          background: rgba(0, 0, 0, 0.45);
          color: #fff;
          font-size: 1.25rem;
          cursor: pointer;
        }
        .dkit-product-gallery__overlay .dkit-product-gallery__nav {
          background: rgba(0, 0, 0, 0.55);
          border-color: rgba(255, 255, 255, 0.25);
          color: #fff;
          z-index: 3;
        }
        .dkit-product-gallery__lightbox-footer {
          flex-shrink: 0;
          border-top: 1px solid rgba(255, 255, 255, 0.12);
          padding: 0.75rem 1rem 1rem;
        }
        .dkit-product-gallery__count {
          margin: 0 0 0.5rem;
          text-align: center;
          color: rgba(255, 255, 255, 0.7);
          font-size: 0.75rem;
        }
        .dkit-product-gallery__overlay .dkit-product-gallery__thumbs {
          margin: 0;
          justify-content: safe center;
        }
        .dkit-product-gallery__overlay .dkit-product-gallery__thumb[aria-selected="true"] {
          border-color: #fff;
        }
        .dkit-product-gallery__variants {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          margin: 0.75rem 0 0;
        }
        .dkit-product-gallery__variant {
          display: inline-flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.35rem 0.75rem;
          border: 1px solid var(--dkit-border, #ddd);
          border-radius: 999px;
          background: transparent;
          cursor: pointer;
          font-size: 0.875rem;
        }
        .dkit-product-gallery__variant[aria-checked="true"] {
          border-color: var(--dkit-accent, #0F766E);
        }
        .dkit-product-gallery__variant img {
          width: 1.25rem;
          height: 1.25rem;
          border-radius: 999px;
          object-fit: cover;
        }
        .dkit-product-gallery__availability {
          margin: 0.5rem 0 0;
          font-size: 0.875rem;
          color: var(--dkit-muted, #555);
        }
        .sr-only {
          position: absolute;
          width: 1px;
          height: 1px;
          padding: 0;
          margin: -1px;
          overflow: hidden;
          clip: rect(0, 0, 0, 0);
          white-space: nowrap;
          border: 0;
        }
      `}</style>

      <div className="dkit-product-gallery__stage">
        <button
          type="button"
          className="dkit-product-gallery__main"
          onClick={() => setOpen(true)}
          aria-label={`Open image ${index + 1} of ${displayImages.length}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={current} alt={alt} />
        </button>
        {multi ? (
          <>
            <button
              type="button"
              className="dkit-product-gallery__nav dkit-product-gallery__nav--prev"
              aria-label="Previous image"
              onClick={() => go(-1)}
            >
              ‹
            </button>
            <button
              type="button"
              className="dkit-product-gallery__nav dkit-product-gallery__nav--next"
              aria-label="Next image"
              onClick={() => go(1)}
            >
              ›
            </button>
          </>
        ) : null}
      </div>

      {multi ? (
        <div
          className="dkit-product-gallery__thumbs"
          role="tablist"
          aria-label="Product images"
        >
          {displayImages.map((src, i) => (
            <button
              key={`thumb-${src}-${i}`}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Show image ${i + 1}`}
              className="dkit-product-gallery__thumb"
              onClick={() => setIndex(i)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" />
            </button>
          ))}
        </div>
      ) : null}

      {variants.length > 0 ? (
        <div>
          <div
            className="dkit-product-gallery__variants"
            role="radiogroup"
            aria-label="Variants"
          >
            {variants.map((v) => (
              <button
                key={v.id}
                type="button"
                role="radio"
                aria-checked={v.id === variantId}
                className="dkit-product-gallery__variant"
                onClick={() => setVariantId(v.id)}
              >
                {v.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={v.imageUrl} alt="" />
                ) : null}
                {v.label}
              </button>
            ))}
          </div>
          {selected?.availabilityLabel ? (
            <p className="dkit-product-gallery__availability">
              {selected.availabilityLabel}
            </p>
          ) : null}
        </div>
      ) : null}

      {open ? (
        <div
          className="dkit-product-gallery__overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby={labelId}
        >
          <p id={labelId} className="sr-only">
            {alt ? `${alt} gallery` : "Product gallery"}
          </p>
          <div className="dkit-product-gallery__lightbox-stage">
            <button
              ref={closeRef}
              type="button"
              className="dkit-product-gallery__close"
              aria-label="Close gallery"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
            <TransformWrapper
              key={current}
              initialScale={1}
              minScale={1}
              maxScale={4}
              centerOnInit
              doubleClick={{ mode: "toggle", step: 0.7 }}
              wheel={{ step: 0.12 }}
              panning={{ velocityDisabled: true }}
            >
              <TransformComponent
                wrapperStyle={{
                  width: "100%",
                  height: "100%",
                  overflow: "hidden",
                }}
                contentStyle={{
                  width: "100%",
                  height: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={current} alt={alt} draggable={false} />
              </TransformComponent>
            </TransformWrapper>
            {multi ? (
              <>
                <button
                  type="button"
                  className="dkit-product-gallery__nav dkit-product-gallery__nav--prev"
                  aria-label="Previous image"
                  onClick={() => go(-1)}
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="dkit-product-gallery__nav dkit-product-gallery__nav--next"
                  aria-label="Next image"
                  onClick={() => go(1)}
                >
                  ›
                </button>
              </>
            ) : null}
          </div>
          {multi ? (
            <div className="dkit-product-gallery__lightbox-footer">
              <p className="dkit-product-gallery__count">
                {index + 1} / {displayImages.length}
                {" · "}
                Scroll or double-click to zoom
              </p>
              <div
                className="dkit-product-gallery__thumbs"
                role="tablist"
                aria-label="Product images"
              >
                {displayImages.map((src, i) => (
                  <button
                    key={`lb-thumb-${src}-${i}`}
                    type="button"
                    role="tab"
                    aria-selected={i === index}
                    aria-label={`Show image ${i + 1}`}
                    className="dkit-product-gallery__thumb"
                    onClick={() => setIndex(i)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt="" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="dkit-product-gallery__count" style={{ paddingBottom: "1rem" }}>
              Scroll or double-click to zoom
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
