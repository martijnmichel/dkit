"use client";

import { useRef } from "react";

export type TestimonialSlide = {
  id: string;
  quote: string;
  author_name: string;
  author_role?: string | null;
  company?: string | null;
  avatarUrl?: string | null;
};

/**
 * Full-bleed CSS scroll-snap carousel.
 * Prev/next only call scrollBy — motion is CSS (snap + smooth scroll).
 */
export function TestimonialsCarouselClient({
  slides,
}: {
  slides: TestimonialSlide[];
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  function scrollByPage(dir: -1 | 1) {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth, behavior: "smooth" });
  }

  if (!slides.length) {
    return <p>No testimonials yet.</p>;
  }

  return (
    <section className="dkit-testimonials-carousel">
      <style>{`
        .dkit-testimonials-carousel {
          position: relative;
          left: 50%;
          width: 100vw;
          max-width: 100vw;
          margin-left: -50vw;
          padding: 3.5rem 0;
          background: #f5f5f5;
        }
        .dkit-testimonials-carousel__intro {
          max-width: 40rem;
          margin: 0 auto 2.5rem;
          padding: 0 1.5rem;
          text-align: center;
        }
        .dkit-testimonials-carousel__intro h2 {
          margin: 0.5rem 0 0;
          font-size: 1.75rem;
        }
        .dkit-testimonials-carousel__eyebrow {
          margin: 0;
          font-size: 0.75rem;
          letter-spacing: 0.2em;
          text-transform: uppercase;
        }
        .dkit-testimonials-carousel__frame {
          position: relative;
          max-width: 56rem;
          margin: 0 auto;
          padding: 0 3rem;
        }
        .dkit-testimonials-carousel__track {
          display: flex;
          overflow-x: auto;
          scroll-snap-type: x mandatory;
          scroll-behavior: smooth;
          overscroll-behavior-x: contain;
          scrollbar-width: none;
          -webkit-overflow-scrolling: touch;
        }
        .dkit-testimonials-carousel__track::-webkit-scrollbar {
          display: none;
        }
        .dkit-testimonials-carousel__slide {
          flex: 0 0 100%;
          scroll-snap-align: center;
          scroll-snap-stop: always;
          box-sizing: border-box;
          padding: 0 1.5rem;
        }
        .dkit-testimonials-carousel__figure {
          margin: 0 auto;
          max-width: 36rem;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
        }
        .dkit-testimonials-carousel__avatar,
        .dkit-testimonials-carousel__avatar-fallback {
          width: 6rem;
          height: 6rem;
          border-radius: 9999px;
          object-fit: cover;
          margin-bottom: 2rem;
          flex-shrink: 0;
        }
        .dkit-testimonials-carousel__avatar-fallback {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: #fff;
          border: 1px solid #ddd;
          font-size: 1.5rem;
          font-weight: 600;
        }
        .dkit-testimonials-carousel__quote {
          margin: 0;
          font-size: 1.35rem;
          line-height: 1.5;
        }
        .dkit-testimonials-carousel__caption {
          margin-top: 2rem;
        }
        .dkit-testimonials-carousel__name {
          display: block;
          font-weight: 600;
          font-size: 1rem;
        }
        .dkit-testimonials-carousel__role {
          display: block;
          margin-top: 0.25rem;
          font-size: 0.875rem;
          color: #666;
        }
        .dkit-testimonials-carousel__nav {
          position: absolute;
          inset: 0 0.25rem;
          display: flex;
          align-items: center;
          justify-content: space-between;
          pointer-events: none;
        }
        .dkit-testimonials-carousel__nav button {
          pointer-events: auto;
          width: 2.25rem;
          height: 2.25rem;
          border-radius: 9999px;
          border: 1px solid #ccc;
          background: #fff;
          cursor: pointer;
        }
        .dkit-testimonials-carousel__nav button:hover {
          background: #f0f0f0;
        }
        @media (prefers-reduced-motion: reduce) {
          .dkit-testimonials-carousel__track {
            scroll-behavior: auto;
          }
        }
      `}</style>

      <header className="dkit-testimonials-carousel__intro">
        <p className="dkit-testimonials-carousel__eyebrow">Testimonials</p>
        <h2>What our clients say</h2>
      </header>

      <div className="dkit-testimonials-carousel__frame">
        <div
          ref={scrollerRef}
          className="dkit-testimonials-carousel__track"
          tabIndex={0}
          aria-roledescription="carousel"
          aria-label="Testimonials"
        >
          {slides.map((t) => (
            <div
              key={t.id}
              className="dkit-testimonials-carousel__slide"
              aria-roledescription="slide"
            >
              <figure className="dkit-testimonials-carousel__figure">
                {t.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    className="dkit-testimonials-carousel__avatar"
                    src={t.avatarUrl}
                    alt=""
                    width={96}
                    height={96}
                  />
                ) : (
                  <span className="dkit-testimonials-carousel__avatar-fallback">
                    {t.author_name.charAt(0)}
                  </span>
                )}
                <blockquote className="dkit-testimonials-carousel__quote">
                  &ldquo;{t.quote}&rdquo;
                </blockquote>
                <figcaption className="dkit-testimonials-carousel__caption">
                  <span className="dkit-testimonials-carousel__name">
                    {t.author_name}
                  </span>
                  {t.author_role || t.company ? (
                    <span className="dkit-testimonials-carousel__role">
                      {[t.author_role, t.company].filter(Boolean).join(" · ")}
                    </span>
                  ) : null}
                </figcaption>
              </figure>
            </div>
          ))}
        </div>

        {slides.length > 1 ? (
          <div className="dkit-testimonials-carousel__nav">
            <button
              type="button"
              aria-label="Previous testimonial"
              onClick={() => scrollByPage(-1)}
            >
              ←
            </button>
            <button
              type="button"
              aria-label="Next testimonial"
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
