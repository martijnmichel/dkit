"use client";

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import {
  Card,
  CardContent,
  CardFooter,
} from "@/components/ui/card";

export type TestimonialSlide = {
  id: string;
  quote: string;
  author_name: string;
  author_role?: string | null;
  company?: string | null;
  avatarUrl?: string | null;
};

/** Full-bleed Embla carousel — one testimonial per slide. */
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
    <section className="relative left-1/2 w-screen max-w-[100vw] -translate-x-1/2 bg-muted/40 py-16 sm:py-20">
      <div className="mx-auto mb-10 max-w-2xl px-6 text-center">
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
              <div className="px-2 sm:px-4">
                <Card className="mx-auto max-w-3xl border border-border bg-background shadow-sm">
                  <CardContent className="px-8 pt-10 pb-6 sm:px-12">
                    <blockquote className="text-center text-xl leading-relaxed text-foreground sm:text-2xl">
                      &ldquo;{t.quote}&rdquo;
                    </blockquote>
                  </CardContent>
                  <CardFooter className="justify-center gap-3 border-t border-border pb-8">
                    {t.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={t.avatarUrl}
                        alt=""
                        className="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-border"
                      />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium text-muted-foreground">
                        {t.author_name.charAt(0)}
                      </span>
                    )}
                    <span className="min-w-0 text-left">
                      <span className="block text-sm font-medium text-foreground">
                        {t.author_name}
                      </span>
                      {t.author_role || t.company ? (
                        <span className="block text-xs text-muted-foreground">
                          {[t.author_role, t.company]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      ) : null}
                    </span>
                  </CardFooter>
                </Card>
              </div>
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
