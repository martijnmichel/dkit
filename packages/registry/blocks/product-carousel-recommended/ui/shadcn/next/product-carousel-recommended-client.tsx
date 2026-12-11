"use client";

import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { ProductCard } from "@/components/dkit/products/card";

export type ProductSlide = {
  id: string;
  title: string;
  href: string;
  summary?: string | null;
  priceText?: string | null;
  imageUrl?: string | null;
};

export function ProductCarouselRecommendedClient({
  slides,
}: {
  slides: ProductSlide[];
}) {
  if (!slides.length) return null;

  return (
    <section className="w-full bg-muted/40 py-12 sm:py-16">
      <div className="container mx-auto mb-8 px-6">
        <div className="dkit-shell--narrow text-center">
        <p className="mb-2 text-xs font-medium tracking-[0.2em] text-primary uppercase">
          Recommended
        </p>
        <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Featured products
        </h2>
        </div>
      </div>

      <Carousel
        opts={{ align: "start", loop: slides.length > 2 }}
        className="container mx-auto px-12 sm:px-16"
      >
        <CarouselContent>
          {slides.map((slide) => (
            <CarouselItem
              key={slide.id}
              className="basis-full sm:basis-1/2 lg:basis-1/3"
            >
              <div className="h-full p-1">
                <ProductCard
                  href={slide.href}
                  title={slide.title}
                  summary={slide.summary}
                  priceText={slide.priceText}
                  imageUrl={slide.imageUrl}
                />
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
