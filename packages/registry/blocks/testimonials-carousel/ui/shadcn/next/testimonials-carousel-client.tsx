"use client";

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";

export type TestimonialSlide = {
  id: string;
  quote: string;
  author_name: string;
  author_role?: string | null;
  company?: string | null;
  avatarUrl?: string | null;
};

/** Full-bleed Embla carousel — quote on the section bg, one slide each. */
export function TestimonialsCarouselClient({
  slides,
}: {
  slides: TestimonialSlide[];
}) {
  if (!slides.length) {
    return (
      <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
        No testimonials yet.
      </p>
    );
  }

  return (
    <section className="relative left-1/2 w-screen max-w-[100vw] -translate-x-1/2 bg-muted/40 py-16 sm:py-24">
      <div className="mx-auto mb-12 max-w-2xl px-6 text-center">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Testimonials
        </p>
        <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          What our clients say
        </h2>
      </div>

      <Carousel
        opts={{ align: "center", loop: slides.length > 1 }}
        className="mx-auto w-full max-w-4xl px-12 sm:px-16"
      >
        <CarouselContent className="-ml-0">
          {slides.map((t) => (
            <CarouselItem key={t.id} className="pl-0 basis-full">
              <figure className="mx-auto flex max-w-2xl flex-col items-center px-6 text-center">
                {t.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={t.avatarUrl}
                    alt=""
                    className="mb-8 h-20 w-20 rounded-full object-cover ring-2 ring-border sm:h-24 sm:w-24"
                  />
                ) : (
                  <span className="mb-8 flex h-20 w-20 items-center justify-center rounded-full bg-background text-2xl font-semibold text-muted-foreground ring-2 ring-border sm:h-24 sm:w-24">
                    {t.author_name.charAt(0)}
                  </span>
                )}
                <blockquote className="text-xl leading-relaxed text-foreground sm:text-2xl sm:leading-relaxed">
                  &ldquo;{t.quote}&rdquo;
                </blockquote>
                <figcaption className="mt-8">
                  <span className="block text-base font-medium text-foreground">
                    {t.author_name}
                  </span>
                  {t.author_role || t.company ? (
                    <span className="mt-1 block text-sm text-muted-foreground">
                      {[t.author_role, t.company].filter(Boolean).join(" · ")}
                    </span>
                  ) : null}
                </figcaption>
              </figure>
            </CarouselItem>
          ))}
        </CarouselContent>
        {slides.length > 1 ? (
          <>
            <CarouselPrevious className="left-2 border-border bg-background sm:left-4" />
            <CarouselNext className="right-2 border-border bg-background sm:right-4" />
          </>
        ) : null}
      </Carousel>
    </section>
  );
}
