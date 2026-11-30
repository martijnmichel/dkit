import {
  getTestimonials,
  testimonialAvatarUrl,
} from "@/lib/dkit/testimonials";

/** Minimal kit — uses shared .dkit-card / type primitives. */
export async function TestimonialsListCards() {
  const testimonials = await getTestimonials();

  return (
    <section>
      <style>{`
        .dkit-testimonials-cards-header {
          text-align: center;
          margin-bottom: 2rem;
        }
        .dkit-testimonials-cards {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 1.5rem;
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .dkit-testimonials-cards blockquote {
          margin: 0;
          flex: 1;
          font-size: 0.9375rem;
          line-height: 1.6;
        }
        .dkit-testimonials-cards__footer {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          margin-top: 1rem;
          padding-top: 1rem;
          border-top: 1px solid #eee;
        }
        .dkit-testimonials-cards__avatar,
        .dkit-testimonials-cards__initial {
          width: 2.5rem;
          height: 2.5rem;
          border-radius: 9999px;
          object-fit: cover;
          flex-shrink: 0;
        }
        .dkit-testimonials-cards__initial {
          display: flex;
          align-items: center;
          justify-content: center;
          background: #eee;
          font-weight: 600;
          font-size: 0.875rem;
        }
        .dkit-testimonials-cards__name {
          font-weight: 600;
          font-size: 0.875rem;
          margin: 0;
        }
        .dkit-testimonials-cards__meta {
          font-size: 0.8125rem;
          color: var(--dkit-muted, #666);
          margin: 0;
        }
      `}</style>

      <div className="dkit-testimonials-cards-header">
        <p className="dkit-label">Testimonials</p>
        <h2 className="dkit-headline">What our clients say</h2>
      </div>

      {testimonials.length === 0 ? (
        <p>No testimonials yet.</p>
      ) : (
        <ul className="dkit-testimonials-cards">
          {testimonials.map((t) => {
            const avatarUrl = testimonialAvatarUrl(t);
            return (
              <li key={t.id} className="dkit-card">
                <blockquote>&ldquo;{t.quote}&rdquo;</blockquote>
                <div className="dkit-testimonials-cards__footer">
                  {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      className="dkit-testimonials-cards__avatar"
                      src={avatarUrl}
                      alt=""
                      width={40}
                      height={40}
                    />
                  ) : (
                    <span className="dkit-testimonials-cards__initial">
                      {t.author_name.charAt(0)}
                    </span>
                  )}
                  <span>
                    <p className="dkit-testimonials-cards__name">
                      {t.author_name}
                    </p>
                    {t.author_role || t.company ? (
                      <p className="dkit-testimonials-cards__meta">
                        {[t.author_role, t.company].filter(Boolean).join(" · ")}
                      </p>
                    ) : null}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
