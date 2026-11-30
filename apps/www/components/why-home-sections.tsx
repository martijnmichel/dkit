import { WhyVisual } from "@/components/why-visual";
import { Button } from "@/components/ui/button";
import { WHY_SECTIONS } from "@/lib/why";
import { ArrowRight } from "lucide-react";

export function WhyHomeSections() {
  return (
    <div className="mt-24 space-y-20 sm:mt-28 sm:space-y-28">
      {WHY_SECTIONS.map((section, index) => {
        const Icon = section.icon;
        const reverse = index % 2 === 1;
        return (
          <section
            key={section.id}
            id={section.id}
            className="scroll-mt-24 grid items-center gap-10 lg:grid-cols-2 lg:gap-14"
          >
            <div className={reverse ? "lg:order-2" : undefined}>
              <div className="inline-flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="size-5" aria-hidden />
              </div>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                {section.title}
              </h2>
              <p className="mt-3 text-lg leading-relaxed text-foreground/90">
                {section.summary}
              </p>
              <p className="mt-2 text-base leading-relaxed text-muted-foreground">
                {section.detail}
              </p>
              <div className="mt-6">
                <Button asChild variant="outline" className="gap-1.5">
                  <a href={`/docs/why/#${section.id}`}>
                    Learn more
                    <ArrowRight className="size-3.5" aria-hidden />
                  </a>
                </Button>
              </div>
            </div>
            <WhyVisual
              id={section.id}
              className={reverse ? "lg:order-1" : undefined}
            />
          </section>
        );
      })}
    </div>
  );
}
