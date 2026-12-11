"use client";

import { useEffect, useId, useRef, useState } from "react";

export function ProductDetailGallery({
  images,
  alt = "",
}: {
  images: string[];
  alt?: string;
}) {
  const labelId = useId();
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  const multi = images.length > 1;
  const current = images[index] ?? images[0];

  const go = (delta: number) => {
    if (!multi) return;
    setIndex((i) => (i + delta + images.length) % images.length);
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
  }, [open, images.length]);

  if (!images.length) return null;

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
          align-items: center;
          justify-content: center;
          background: rgba(0, 0, 0, 0.88);
          padding: 1rem;
        }
        .dkit-product-gallery__lightbox {
          position: relative;
          max-width: min(56rem, 96vw);
          max-height: 90vh;
        }
        .dkit-product-gallery__lightbox img {
          display: block;
          max-width: 100%;
          max-height: 80vh;
          margin: 0 auto;
          object-fit: contain;
        }
        .dkit-product-gallery__close {
          position: absolute;
          top: -2.5rem;
          right: 0;
          border: 0;
          background: transparent;
          color: #fff;
          font-size: 1.5rem;
          cursor: pointer;
        }
        .dkit-product-gallery__overlay .dkit-product-gallery__nav {
          background: rgba(0, 0, 0, 0.55);
          border-color: rgba(255, 255, 255, 0.25);
          color: #fff;
        }
        .dkit-product-gallery__count {
          position: absolute;
          bottom: -2rem;
          left: 50%;
          transform: translateX(-50%);
          color: rgba(255, 255, 255, 0.85);
          font-size: 0.875rem;
        }
      `}</style>

      <div className="dkit-product-gallery__stage">
        <button
          type="button"
          className="dkit-product-gallery__main"
          onClick={() => setOpen(true)}
          aria-label={`Open image ${index + 1} of ${images.length}`}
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
          {images.map((src, i) => (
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

      {open ? (
        <div
          className="dkit-product-gallery__overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby={labelId}
          onClick={() => setOpen(false)}
        >
          <div
            className="dkit-product-gallery__lightbox"
            onClick={(e) => e.stopPropagation()}
          >
            <p id={labelId} className="sr-only">
              {alt ? `${alt} gallery` : "Product gallery"}
            </p>
            <button
              ref={closeRef}
              type="button"
              className="dkit-product-gallery__close"
              aria-label="Close gallery"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={current} alt={alt} />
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
                <p className="dkit-product-gallery__count">
                  {index + 1} / {images.length}
                </p>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
