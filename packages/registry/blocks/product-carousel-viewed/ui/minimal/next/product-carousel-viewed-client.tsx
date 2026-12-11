"use client";

import { useEffect, useState } from "react";
import {
  loadViewedProducts,
  type ViewedProductSlide,
} from "./product-carousel-viewed-actions";

const STORAGE_KEY = "dkit_products_viewed";
const MAX_VIEWED = 20;

function readViewedIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === "string");
  } catch {
    return [];
  }
}

function writeViewedIds(ids: string[]) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(ids.slice(0, MAX_VIEWED)),
    );
  } catch {
    /* ignore */
  }
}

/** Records a product id in localStorage (ids only). */
export function ProductViewedTracker({ productId }: { productId: string }) {
  useEffect(() => {
    if (!productId) return;
    const ids = readViewedIds().filter((id) => id !== productId);
    ids.unshift(productId);
    writeViewedIds(ids);
  }, [productId]);
  return null;
}

export function ProductCarouselViewedClient({
  excludeId,
}: {
  excludeId?: string;
}) {
  const [slides, setSlides] = useState<ViewedProductSlide[]>([]);

  useEffect(() => {
    let cancelled = false;
    const ids = readViewedIds().filter((id) => id !== excludeId);
    if (!ids.length) {
      setSlides([]);
      return;
    }
    void loadViewedProducts(ids).then((next) => {
      if (!cancelled) setSlides(next);
    });
    return () => {
      cancelled = true;
    };
  }, [excludeId]);

  if (!slides.length) return null;

  return (
    <section>
      <style>{`
        .dkit-viewed-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
          gap: 1rem;
        }
        .dkit-viewed-item {
          text-decoration: none;
          color: inherit;
        }
        .dkit-viewed-item img {
          width: 100%;
          aspect-ratio: 4 / 3;
          object-fit: cover;
          border-radius: 0.25rem;
        }
        .dkit-viewed-item__placeholder {
          width: 100%;
          aspect-ratio: 4 / 3;
          background: var(--dkit-muted-bg, #f5f5f5);
          border-radius: 0.25rem;
        }
      `}</style>
      <h2>Previously viewed</h2>
      <div className="dkit-viewed-grid">
        {slides.map((slide) => (
          <a key={slide.id} href={slide.href} className="dkit-viewed-item">
            {slide.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={slide.imageUrl} alt="" />
            ) : (
              <div className="dkit-viewed-item__placeholder" />
            )}
            <h3 style={{ margin: "0.5rem 0 0", fontSize: "0.875rem" }}>
              {slide.title}
            </h3>
            {slide.price ? (
              <p
                style={{
                  margin: "0.25rem 0 0",
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  color: "var(--dkit-accent, #0F766E)",
                }}
              >
                {slide.price}
              </p>
            ) : null}
          </a>
        ))}
      </div>
    </section>
  );
}
