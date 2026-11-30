import {
  getTestimonials,
  testimonialAvatarUrl,
} from "@/lib/dkit/testimonials";

/** Minimal kit — stacked list (shared type primitives). */
export async function TestimonialsList() {
  const testimonials = await getTestimonials();

  return (
    <section>
      <style>{`
        .dkit-testimonials-list {
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .dkit-testimonials-list > li {
          display: flex;
          gap: 1rem;
          padding: 1rem 0;
          border-bottom: 1px solid var(--dkit-border, #ddd);
        }
        .dkit-testimonials-list > li:last-child {
          border-bottom: 0;
        }
        .dkit-testimonials-list__avatar,
        .dkit-testimonials-list__initial {
          flex: 0 0 auto;
          width: 3rem;
          height: 3rem;
          border-radius: 9999px;
          object-fit: cover;
        }
        .dkit-testimonials-list__initial {
          display: flex;
          align-items: center;
          justify-content: center;
          background: #eee;
          font-weight: 700;
          font-size: 1rem;
        }
        .dkit-testimonials-list__body {
          min-width: 0;
          flex: 1;
        }
        .dkit-testimonials-list__quote {
          margin: 0;
          line-height: 1.5;
        }
        .dkit-testimonials-list__meta {
          margin: 0.75rem 0 0;
          font-size: 0.875rem;
          color: var(--dkit-muted, #666);
        }
        .dkit-testimonials-list__name {
          font-weight: 600;
          color: var(--dkit-fg, #111);
        }
      `}</style>

      <header>
        <p className="dkit-label">Testimonials</p>
        <h1 className="dkit-headline">What our clients say</h1>
      </header>

      {testimonials.length === 0 ? (
        <p>No testimonials yet.</p>
      ) : (
        <ul className="dkit-testimonials-list">
          {testimonials.map((t) => {
            const avatarUrl = testimonialAvatarUrl(t);
            return (
              <li key={t.id}>
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    className="dkit-testimonials-list__avatar"
                    src={avatarUrl}
                    alt=""
                    width={48}
                    height={48}
                  />
                ) : (
                  <span className="dkit-testimonials-list__initial">
                    {t.author_name.charAt(0)}
                  </span>
                )}
                <div className="dkit-testimonials-list__body">
                  <blockquote className="dkit-testimonials-list__quote">
                    &ldquo;{t.quote}&rdquo;
                  </blockquote>
                  <p className="dkit-testimonials-list__meta">
                    <span className="dkit-testimonials-list__name">
                      {t.author_name}
                    </span>
                    {t.author_role || t.company
                      ? ` · ${[t.author_role, t.company].filter(Boolean).join(" · ")}`
                      : null}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
