"use client";

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";

export type ProjectSlide = {
  id: string;
  title: string;
  href: string;
  summary?: string | null;
  client?: string | null;
  location?: string | null;
  imageUrl?: string | null;
};

/** Full-bleed Embla carousel — one project per slide on the section bg. */
export function ProjectsCarouselClient({
  slides,
}: {
  slides: ProjectSlide[];
}) {
  if (!slides.length) {
    return (
      <p className="rounded-xl border border-dashed border-border px-6 py-12 text-center text-muted-foreground">
        No published projects yet.
      </p>
    );
  }

  return (
    <section className="relative left-1/2 w-screen max-w-[100vw] -translate-x-1/2 bg-muted/40 py-16 sm:py-24">
      <div className="mx-auto mb-12 max-w-2xl px-6 text-center">
        <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Portfolio
        </p>
        <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Selected work
        </h2>
      </div>

      <Carousel
        opts={{ align: "center", loop: slides.length > 1 }}
        className="mx-auto w-full max-w-5xl px-12 sm:px-16"
      >
        <CarouselContent className="-ml-0">
          {slides.map((project) => (
            <CarouselItem key={project.id} className="pl-0 basis-full">
              <a
                href={project.href}
                className="group mx-auto flex max-w-4xl flex-col no-underline"
              >
                {project.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={project.imageUrl}
                    alt=""
                    className="aspect-[16/9] w-full object-cover"
                  />
                ) : (
                  <div className="flex aspect-[16/9] w-full items-center justify-center bg-background text-muted-foreground">
                    No image
                  </div>
                )}
                <div className="mt-8 px-2 text-center sm:px-6">
                  {(project.client || project.location) && (
                    <p className="mb-2 text-xs tracking-wide text-muted-foreground uppercase">
                      {[project.client, project.location]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                  <h3 className="text-2xl font-semibold tracking-tight text-foreground transition-colors group-hover:text-primary sm:text-3xl">
                    {project.title}
                  </h3>
                  {project.summary ? (
                    <p className="mx-auto mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">
                      {project.summary}
                    </p>
                  ) : null}
                  <span className="mt-5 inline-block text-sm font-medium text-primary">
                    View project →
                  </span>
                </div>
              </a>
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
