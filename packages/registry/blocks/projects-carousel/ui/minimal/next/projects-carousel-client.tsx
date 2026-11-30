"use client";

import { useRef } from "react";

export type ProjectSlide = {
  id: string;
  title: string;
  href: string;
  summary?: string | null;
  client?: string | null;
  location?: string | null;
  imageUrl?: string | null;
};

/**
 * Full-bleed CSS scroll-snap carousel.
 * Prev/next only call scrollBy — motion is CSS (snap + smooth scroll).
 */
export function ProjectsCarouselClient({
  slides,
}: {
  slides: ProjectSlide[];
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  function scrollByPage(dir: -1 | 1) {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth, behavior: "smooth" });
  }

  if (!slides.length) {
    return <p>No published projects yet.</p>;
  }

  return (
    <section className="dkit-projects-carousel">
      <style>{`
        .dkit-projects-carousel {
          position: relative;
          left: 50%;
          width: 100vw;
          max-width: 100vw;
          margin-left: -50vw;
          padding: 3.5rem 0;
          background: #f5f5f5;
        }
        .dkit-projects-carousel__intro {
          max-width: 40rem;
          margin: 0 auto 2.5rem;
          padding: 0 1.5rem;
          text-align: center;
        }
        .dkit-projects-carousel__intro h2 {
          margin: 0.5rem 0 0;
          font-size: 1.75rem;
        }
        .dkit-projects-carousel__eyebrow {
          margin: 0;
          font-size: 0.75rem;
          letter-spacing: 0.2em;
          text-transform: uppercase;
        }
        .dkit-projects-carousel__frame {
          position: relative;
          max-width: 64rem;
          margin: 0 auto;
          padding: 0 3rem;
        }
        .dkit-projects-carousel__track {
          display: flex;
          overflow-x: auto;
          scroll-snap-type: x mandatory;
          scroll-behavior: smooth;
          overscroll-behavior-x: contain;
          scrollbar-width: none;
          -webkit-overflow-scrolling: touch;
        }
        .dkit-projects-carousel__track::-webkit-scrollbar {
          display: none;
        }
        .dkit-projects-carousel__slide {
          flex: 0 0 100%;
          scroll-snap-align: center;
          scroll-snap-stop: always;
          box-sizing: border-box;
        }
        .dkit-projects-carousel__link {
          display: block;
          max-width: 56rem;
          margin: 0 auto;
          color: inherit;
          text-decoration: none;
        }
        .dkit-projects-carousel__media,
        .dkit-projects-carousel__placeholder {
          display: block;
          width: 100%;
          aspect-ratio: 16 / 9;
          object-fit: cover;
          background: #e5e5e5;
        }
        .dkit-projects-carousel__placeholder {
          display: flex;
          align-items: center;
          justify-content: center;
          color: #666;
        }
        .dkit-projects-carousel__body {
          margin-top: 1.75rem;
          padding: 0 0.5rem;
          text-align: center;
        }
        .dkit-projects-carousel__meta {
          margin: 0 0 0.5rem;
          font-size: 0.75rem;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #666;
        }
        .dkit-projects-carousel__title {
          margin: 0;
          font-size: 1.75rem;
        }
        .dkit-projects-carousel__summary {
          margin: 0.75rem auto 0;
          max-width: 36rem;
          line-height: 1.5;
          color: #555;
        }
        .dkit-projects-carousel__cta {
          display: inline-block;
          margin-top: 1.25rem;
          font-size: 0.875rem;
          font-weight: 600;
        }
        .dkit-projects-carousel__nav {
          position: absolute;
          inset: 0 0.25rem;
          display: flex;
          align-items: center;
          justify-content: space-between;
          pointer-events: none;
        }
        .dkit-projects-carousel__nav button {
          pointer-events: auto;
          width: 2.25rem;
          height: 2.25rem;
          border-radius: 9999px;
          border: 1px solid #ccc;
          background: #fff;
          cursor: pointer;
        }
        .dkit-projects-carousel__nav button:hover {
          background: #f0f0f0;
        }
        @media (prefers-reduced-motion: reduce) {
          .dkit-projects-carousel__track {
            scroll-behavior: auto;
          }
        }
      `}</style>

      <header className="dkit-projects-carousel__intro">
        <p className="dkit-projects-carousel__eyebrow">Portfolio</p>
        <h2>Selected work</h2>
      </header>

      <div className="dkit-projects-carousel__frame">
        <div
          ref={scrollerRef}
          className="dkit-projects-carousel__track"
          tabIndex={0}
          aria-roledescription="carousel"
          aria-label="Projects"
        >
          {slides.map((project) => (
            <div
              key={project.id}
              className="dkit-projects-carousel__slide"
              aria-roledescription="slide"
            >
              <a className="dkit-projects-carousel__link" href={project.href}>
                {project.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    className="dkit-projects-carousel__media"
                    src={project.imageUrl}
                    alt=""
                  />
                ) : (
                  <div className="dkit-projects-carousel__placeholder">
                    No image
                  </div>
                )}
                <div className="dkit-projects-carousel__body">
                  {project.client || project.location ? (
                    <p className="dkit-projects-carousel__meta">
                      {[project.client, project.location]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  ) : null}
                  <h3 className="dkit-projects-carousel__title">
                    {project.title}
                  </h3>
                  {project.summary ? (
                    <p className="dkit-projects-carousel__summary">
                      {project.summary}
                    </p>
                  ) : null}
                  <span className="dkit-projects-carousel__cta">
                    View project →
                  </span>
                </div>
              </a>
            </div>
          ))}
        </div>

        {slides.length > 1 ? (
          <div className="dkit-projects-carousel__nav">
            <button
              type="button"
              aria-label="Previous project"
              onClick={() => scrollByPage(-1)}
            >
              ←
            </button>
            <button
              type="button"
              aria-label="Next project"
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
