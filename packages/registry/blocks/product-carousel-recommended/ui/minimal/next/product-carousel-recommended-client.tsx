"use client";

import { useRef } from "react";
import { ProductCard } from "@/components/dkit/products/card";

export type ProductSlide = {
  id: string;
  title: string;
  href: string;
  summary?: string | null;
  priceText?: string | null;
  imageUrl?: string | null;
};

export function ProductCarouselRecommendedClient({
  slides,
  eyebrow = "Recommended",
  title = "Featured products",
}: {
  slides: ProductSlide[];
  eyebrow?: string;
  title?: string;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  function scrollByPage(dir: -1 | 1) {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth, behavior: "smooth" });
  }

  if (!slides.length) return null;

  return (
    <section className="dkit-product-carousel-recommended">
      <style>{`
        .dkit-product-carousel-recommended {
          width: 100%;
          padding: 3rem 0;
          background: var(--dkit-muted-bg, #f5f5f5);
        }
        .dkit-product-carousel-recommended__intro {
          margin: 0 auto 1.5rem;
          text-align: center;
        }
        .dkit-product-carousel-recommended__eyebrow {
          margin: 0 0 0.5rem;
          font-size: 0.75rem;
          letter-spacing: 0.2em;
          text-transform: uppercase;
          color: var(--dkit-accent, #0F766E);
        }
        .dkit-product-carousel-recommended__intro h2 {
          margin: 0;
          font-size: 1.5rem;
        }
        .dkit-product-carousel-recommended__frame {
          margin: 0 auto;
        }
        .dkit-product-carousel-recommended__track {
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
        .dkit-product-carousel-recommended__track::-webkit-scrollbar {
          display: none;
        }
        .dkit-product-carousel-recommended__slide {
          flex: 0 0 calc(33.333% - 0.667rem);
          min-width: 200px;
          scroll-snap-align: start;
          box-sizing: border-box;
        }
        .dkit-product-carousel-recommended__nav {
          display: flex;
          gap: 0.5rem;
          justify-content: flex-end;
          margin-top: 0.75rem;
        }
        .dkit-product-carousel-recommended__nav button {
          width: 2rem;
          height: 2rem;
          border-radius: 9999px;
          border: 1px solid var(--dkit-border, #ccc);
          background: #fff;
          cursor: pointer;
        }
        @media (max-width: 640px) {
          .dkit-product-carousel-recommended__slide {
            flex: 0 0 80%;
          }
        }
      `}</style>
      <div className="dkit-product-carousel-recommended__intro container mx-auto">
        <p className="dkit-product-carousel-recommended__eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
      </div>
      <div className="dkit-product-carousel-recommended__frame container mx-auto">
        <div
          ref={scrollerRef}
          className="dkit-product-carousel-recommended__track"
        >
          {slides.map((slide) => (
            <div
              key={slide.id}
              className="dkit-product-carousel-recommended__slide"
            >
              <ProductCard
                href={slide.href}
                title={slide.title}
                summary={slide.summary}
                priceText={slide.priceText}
                imageUrl={slide.imageUrl}
              />
            </div>
          ))}
        </div>
        {slides.length > 1 ? (
          <div className="dkit-product-carousel-recommended__nav">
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
