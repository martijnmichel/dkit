"use client";

import { useEffect, useState } from "react";
import { ProductCard } from "@/components/dkit/products/card";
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
      `}</style>
      <h2>Previously viewed</h2>
      <div className="dkit-viewed-grid">
        {slides.map((slide) => (
          <ProductCard
            key={slide.id}
            href={slide.href}
            title={slide.title}
            priceText={slide.price}
            imageUrl={slide.imageUrl}
          />
        ))}
      </div>
    </section>
  );
}
