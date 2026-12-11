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

export function ProductCarouselCategoryClient({
  slides,
}: {
  slides: ProductSlide[];
}) {
  if (!slides.length) return null;

  return (
    <section className="w-full py-12 sm:py-16">
      <div className="mx-auto mb-8 max-w-2xl px-6">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">
          More in this category
        </h2>
      </div>

      <Carousel
        opts={{ align: "start", loop: slides.length > 2 }}
        className="mx-auto w-full max-w-5xl px-12 sm:px-16"
      >
        <CarouselContent className="-ml-4">
          {slides.map((slide) => (
            <CarouselItem
              key={slide.id}
              className="pl-4 basis-full sm:basis-1/2 lg:basis-1/3"
            >
              <ProductCard
                href={slide.href}
                title={slide.title}
                summary={slide.summary}
                priceText={slide.priceText}
                imageUrl={slide.imageUrl}
              />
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
