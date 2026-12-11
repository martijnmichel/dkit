"use client";

import { useRef } from "react";

export type ProductSlide = {
  id: string;
  title: string;
  href: string;
  price: string | null;
  imageUrl: string | null;
};

export function ProductCarouselRecommendedClient({
  slides,
}: {
  slides: ProductSlide[];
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
        .dkit-product-carousel-recommended h2 { margin: 0 0 1.25rem; font-size: 1.5rem; }
        .dkit-product-carousel-recommended__track { display: flex; gap: 1rem; overflow-x: auto; scroll-snap-type: x mandatory; scroll-behavior: smooth; scrollbar-width: none; }
        .dkit-product-carousel-recommended__track::-webkit-scrollbar { display: none; }
        .dkit-product-carousel-recommended__slide { flex: 0 0 calc(33.333% - 0.667rem); scroll-snap-align: start; min-width: 200px; }
        .dkit-product-carousel-recommended__slide a { color: inherit; text-decoration: none; }
        .dkit-product-carousel-recommended__slide img { display: block; width: 100%; aspect-ratio: 4/3; object-fit: cover; border-radius: 0.5rem; }
        .dkit-product-carousel-recommended__slide h3 { margin: 0.75rem 0 0; font-size: 1rem; }
        .dkit-product-carousel-recommended__slide p { margin: 0.25rem 0 0; font-size: 0.875rem; color: #666; }
        .dkit-product-carousel-recommended__nav { display: flex; gap: 0.5rem; justify-content: flex-end; margin-top: 0.75rem; }
        .dkit-product-carousel-recommended__nav button { width: 2rem; height: 2rem; border-radius: 9999px; border: 1px solid #ccc; background: #fff; cursor: pointer; }
        @media (max-width: 640px) { .dkit-product-carousel-recommended__slide { flex: 0 0 80%; } }
      `}</style>
      <h2>Recommended</h2>
      <div>
        <div ref={scrollerRef} className="dkit-product-carousel-recommended__track">
          {slides.map((slide) => (
            <div key={slide.id} className="dkit-product-carousel-recommended__slide">
              <a href={slide.href}>
                {slide.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={slide.imageUrl} alt="" />
                ) : (
                  <div style={{ aspectRatio: "4/3", background: "#e5e5e5", borderRadius: "0.5rem", display: "flex", alignItems: "center", justifyContent: "center", color: "#666" }}>No image</div>
                )}
                <h3>{slide.title}</h3>
                {slide.price ? <p>{slide.price}</p> : null}
              </a>
            </div>
          ))}
        </div>
        {slides.length > 3 ? (
          <div className="dkit-product-carousel-recommended__nav">
            <button type="button" aria-label="Previous" onClick={() => scrollByPage(-1)}>←</button>
            <button type="button" aria-label="Next" onClick={() => scrollByPage(1)}>→</button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
