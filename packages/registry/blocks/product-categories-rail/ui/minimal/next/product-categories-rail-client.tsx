"use client";

import { useEffect, useRef, useState } from "react";

export type CategoryRailItem = {
  id: string;
  title: string;
  href: string;
  imageUrl?: string | null;
};

export function ProductCategoriesRailClient({
  items,
}: {
  items: CategoryRailItem[];
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    const update = () => {
      setCanPrev(el.scrollLeft > 2);
      setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
    };

    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [items.length]);

  if (!items.length) return null;

  const scrollBy = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(160, el.clientWidth * 0.6), behavior: "smooth" });
  };

  return (
    <section className="dkit-categories-rail">
      <style>{`
        .dkit-categories-rail {
          position: relative;
          border-bottom: 1px solid var(--dkit-border, #ddd);
          padding: 0.75rem 0;
        }
        .dkit-categories-rail__viewport {
          display: flex;
          gap: 0.5rem;
          overflow-x: auto;
          scroll-snap-type: x proximity;
          scrollbar-width: none;
          padding: 0 2.5rem;
          -webkit-overflow-scrolling: touch;
        }
        .dkit-categories-rail__viewport::-webkit-scrollbar {
          display: none;
        }
        .dkit-categories-rail__chip {
          flex: 0 0 auto;
          scroll-snap-align: start;
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          height: 2rem;
          padding: 0 1rem;
          border: 1px solid var(--dkit-border, #ddd);
          border-radius: 999px;
          text-decoration: none;
          color: inherit;
          font-size: 0.875rem;
          white-space: nowrap;
        }
        .dkit-categories-rail__chip img {
          width: 1.25rem;
          height: 1.25rem;
          border-radius: 999px;
          object-fit: cover;
        }
        .dkit-categories-rail__chip:hover {
          border-color: var(--dkit-accent, #0F766E);
          color: var(--dkit-accent, #0F766E);
        }
        .dkit-categories-rail__nav {
          position: absolute;
          top: 50%;
          transform: translateY(-50%);
          z-index: 1;
          width: 2rem;
          height: 2rem;
          border: 1px solid var(--dkit-border, #ddd);
          border-radius: 999px;
          background: var(--dkit-bg, #fff);
          cursor: pointer;
        }
        .dkit-categories-rail__nav:disabled {
          opacity: 0.35;
          cursor: default;
        }
        .dkit-categories-rail__nav--prev { left: 0.25rem; }
        .dkit-categories-rail__nav--next { right: 0.25rem; }
      `}</style>

      <button
        type="button"
        className="dkit-categories-rail__nav dkit-categories-rail__nav--prev"
        aria-label="Previous categories"
        disabled={!canPrev}
        onClick={() => scrollBy(-1)}
      >
        ‹
      </button>
      <div ref={scrollerRef} className="dkit-categories-rail__viewport">
        {items.map((item) => (
          <a key={item.id} href={item.href} className="dkit-categories-rail__chip">
            {item.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.imageUrl} alt="" />
            ) : null}
            {item.title}
          </a>
        ))}
      </div>
      <button
        type="button"
        className="dkit-categories-rail__nav dkit-categories-rail__nav--next"
        aria-label="Next categories"
        disabled={!canNext}
        onClick={() => scrollBy(1)}
      >
        ›
      </button>
    </section>
  );
}
