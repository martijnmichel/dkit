import {
  getTestimonials,
  testimonialAvatarUrl,
} from "@/lib/dkit/testimonials";

/** Minimal kit — semantic HTML + small inlined layout CSS (no Tailwind). */
export async function TestimonialsList() {
  const testimonials = await getTestimonials();

  return (
    <section>
      <style>{`
        .dkit-testimonials-header {
          text-align: center;
          margin-bottom: 2rem;
        }
        .dkit-testimonials-header h2 {
          margin: 0;
          font-size: 1.75rem;
        }
        .dkit-testimonials-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 1.5rem;
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .dkit-testimonial-card {
          border: 1px solid #ddd;
          border-radius: 0.75rem;
          padding: 1.5rem;
          display: flex;
          flex-direction: column;
        }
        .dkit-testimonial-card blockquote {
          margin: 0;
          flex: 1;
          font-size: 0.9375rem;
          line-height: 1.6;
        }
        .dkit-testimonial-footer {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          margin-top: 1rem;
          padding-top: 1rem;
          border-top: 1px solid #eee;
        }
        .dkit-testimonial-avatar {
          width: 2.5rem;
          height: 2.5rem;
          border-radius: 9999px;
          object-fit: cover;
          flex-shrink: 0;
        }
        .dkit-testimonial-initial {
          width: 2.5rem;
          height: 2.5rem;
          border-radius: 9999px;
          background: #eee;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          font-size: 0.875rem;
          flex-shrink: 0;
        }
        .dkit-testimonial-name {
          font-weight: 600;
          font-size: 0.875rem;
          margin: 0;
        }
        .dkit-testimonial-meta {
          font-size: 0.8125rem;
          color: #666;
          margin: 0;
        }
      `}</style>

      <div className="dkit-testimonials-header">
        <h2>What our clients say</h2>
      </div>

      {testimonials.length === 0 ? (
        <p>No testimonials yet.</p>
      ) : (
        <ul className="dkit-testimonials-grid">
          {testimonials.map((t) => {
            const avatarUrl = testimonialAvatarUrl(t);
            return (
              <li key={t.id} className="dkit-testimonial-card">
                <blockquote>&ldquo;{t.quote}&rdquo;</blockquote>
                <div className="dkit-testimonial-footer">
                  {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      className="dkit-testimonial-avatar"
                      src={avatarUrl}
                      alt=""
                      width={40}
                      height={40}
                    />
                  ) : (
                    <span className="dkit-testimonial-initial">
                      {t.author_name.charAt(0)}
                    </span>
                  )}
                  <span>
                    <p className="dkit-testimonial-name">{t.author_name}</p>
                    {(t.author_role || t.company) ? (
                      <p className="dkit-testimonial-meta">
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
