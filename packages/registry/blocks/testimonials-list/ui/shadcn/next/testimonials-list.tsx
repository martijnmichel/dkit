import {
  getTestimonials,
  testimonialAvatarUrl,
} from "@/lib/dkit/testimonials";

/** Styled with shadcn theme tokens — inherits your app theme (Next shadcn/ui). */
export async function TestimonialsList() {
  const testimonials = await getTestimonials();

  return (
    <div className="relative mx-auto max-w-5xl px-6 py-16 sm:py-20">
      <header className="mb-12 text-center">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Testimonials
        </p>
        <h2 className="text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
          What our clients say
        </h2>
      </header>

      {testimonials.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-muted/40 px-6 py-10 text-center text-muted-foreground">
          No testimonials yet.
        </p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {testimonials.map((t) => {
            const avatarUrl = testimonialAvatarUrl(t);
            return (
              <figure
                key={t.id}
                className="flex flex-col rounded-xl border border-border bg-card p-6"
              >
                <blockquote className="flex-1 text-sm leading-relaxed text-card-foreground">
                  &ldquo;{t.quote}&rdquo;
                </blockquote>
                <figcaption className="mt-4 flex items-center gap-3 border-t border-border pt-4">
                  {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={avatarUrl}
                      alt=""
                      className="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-border"
                    />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium text-muted-foreground">
                      {t.author_name.charAt(0)}
                    </span>
                  )}
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-foreground">
                      {t.author_name}
                    </span>
                    {(t.author_role || t.company) ? (
                      <span className="block text-xs text-muted-foreground">
                        {[t.author_role, t.company].filter(Boolean).join(" · ")}
                      </span>
                    ) : null}
                  </span>
                </figcaption>
              </figure>
            );
          })}
        </div>
      )}
    </div>
  );
}
