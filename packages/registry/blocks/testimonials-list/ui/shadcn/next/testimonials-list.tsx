import {
  getTestimonials,
  testimonialAvatarUrl,
} from "@/lib/dkit/testimonials";

export async function TestimonialsList() {
  const testimonials = await getTestimonials();

  return (
    <div className="relative container mx-auto px-6 py-16 sm:py-20">
      <div className="dkit-shell--narrow mx-auto">
      <header className="mb-12 border-b border-border pb-10">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Testimonials
        </p>
        <h1 className="font-heading text-4xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
          What our clients say
        </h1>
      </header>

      {testimonials.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-muted/40 px-6 py-10 text-center text-muted-foreground">
          No testimonials yet.
        </p>
      ) : (
        <ul className="space-y-1">
          {testimonials.map((t) => {
            const avatarUrl = testimonialAvatarUrl(t);
            return (
              <li key={t.id}>
                <div className="flex gap-5 rounded-xl px-4 py-5">
                  {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={avatarUrl}
                      alt=""
                      className="mt-0.5 h-12 w-12 shrink-0 rounded-full object-cover ring-1 ring-border"
                    />
                  ) : (
                    <span className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted text-base font-semibold text-muted-foreground ring-1 ring-border">
                      {t.author_name.charAt(0)}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <blockquote className="text-base leading-relaxed text-foreground">
                      &ldquo;{t.quote}&rdquo;
                    </blockquote>
                    <p className="mt-3 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">
                        {t.author_name}
                      </span>
                      {t.author_role || t.company ? (
                        <>
                          <span aria-hidden>·</span>
                          <span>
                            {[t.author_role, t.company]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </>
                      ) : null}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
    </div>
  );
}
