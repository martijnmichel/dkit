"use client";

import { useEffect, useRef, useState } from "react";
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
  const scrollerRef = useRef<HTMLDivElement>(null);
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

  function scrollByPage(dir: -1 | 1) {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth, behavior: "smooth" });
  }

  if (!slides.length) return null;

  return (
    <section className="dkit-product-carousel-viewed">
      <style>{`
        .dkit-product-carousel-viewed {
          width: 100%;
          padding: 3rem 0;
        }
        .dkit-product-carousel-viewed__intro {
          max-width: 40rem;
          margin: 0 auto 1.5rem;
          padding: 0 1.5rem;
        }
        .dkit-product-carousel-viewed__intro h2 {
          margin: 0;
          font-size: 1.5rem;
        }
        .dkit-product-carousel-viewed__frame {
          max-width: 64rem;
          margin: 0 auto;
          padding: 0 1.5rem;
        }
        .dkit-product-carousel-viewed__track {
          display: flex;
          gap: 1rem;
          overflow-x: auto;
          scroll-snap-type: x mandatory;
          scroll-behavior: smooth;
          overscroll-behavior-x: contain;
          scrollbar-width: none;
          -webkit-overflow-scrolling: touch;
          padding: 0.25rem;
          margin: -0.25rem;
        }
        .dkit-product-carousel-viewed__track::-webkit-scrollbar {
          display: none;
        }
        .dkit-product-carousel-viewed__slide {
          flex: 0 0 calc(33.333% - 0.667rem);
          min-width: 200px;
          scroll-snap-align: start;
          box-sizing: border-box;
        }
        .dkit-product-carousel-viewed__nav {
          display: flex;
          gap: 0.5rem;
          justify-content: flex-end;
          margin-top: 0.75rem;
        }
        .dkit-product-carousel-viewed__nav button {
          width: 2rem;
          height: 2rem;
          border-radius: 9999px;
          border: 1px solid var(--dkit-border, #ccc);
          background: #fff;
          cursor: pointer;
        }
        @media (max-width: 640px) {
          .dkit-product-carousel-viewed__slide {
            flex: 0 0 80%;
          }
        }
      `}</style>
      <div className="dkit-product-carousel-viewed__intro">
        <h2>Previously viewed</h2>
      </div>
      <div className="dkit-product-carousel-viewed__frame">
        <div ref={scrollerRef} className="dkit-product-carousel-viewed__track">
          {slides.map((slide) => (
            <div
              key={slide.id}
              className="dkit-product-carousel-viewed__slide"
            >
              <ProductCard
                href={slide.href}
                title={slide.title}
                priceText={slide.price}
                imageUrl={slide.imageUrl}
              />
            </div>
          ))}
        </div>
        {slides.length > 1 ? (
          <div className="dkit-product-carousel-viewed__nav">
            <button
              type="button"
              aria-label="Previous"
              onClick={() => scrollByPage(-1)}
            >
              ←
            </button>
            <button
              type="button"
              aria-label="Next"
              onClick={() => scrollByPage(1)}
            >
              →
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
