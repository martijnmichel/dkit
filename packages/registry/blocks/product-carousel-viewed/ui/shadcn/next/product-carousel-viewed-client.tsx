"use client";

import { useEffect, useState } from "react";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import {
  loadViewedProducts,
  type ViewedProductSlide,
} from "./product-carousel-viewed-actions";

const STORAGE_KEY = "dkit_products_viewed";
const MAX_VIEWED = 20;

function readViewedIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === "string");
  } catch {
    return [];
  }
}

function writeViewedIds(ids: string[]) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(ids.slice(0, MAX_VIEWED)),
    );
  } catch {
    /* ignore */
  }
}

/** Records a product id in localStorage (ids only). */
export function ProductViewedTracker({ productId }: { productId: string }) {
  useEffect(() => {
    if (!productId) return;
    const ids = readViewedIds().filter((id) => id !== productId);
    ids.unshift(productId);
    writeViewedIds(ids);
  }, [productId]);
  return null;
}

export function ProductCarouselViewedClient({
  excludeId,
}: {
  excludeId?: string;
}) {
  const [slides, setSlides] = useState<ViewedProductSlide[]>([]);

  useEffect(() => {
    let cancelled = false;
    const ids = readViewedIds().filter((id) => id !== excludeId);
    if (!ids.length) {
      setSlides([]);
      return;
    }
    void loadViewedProducts(ids).then((next) => {
      if (!cancelled) setSlides(next);
    });
    return () => {
      cancelled = true;
    };
  }, [excludeId]);

  if (!slides.length) return null;

  return (
    <section className="w-full py-12 sm:py-16">
      <div className="mx-auto mb-8 max-w-2xl px-6">
        <h2 className="text-2xl font-semibold tracking-tight text-foreground">
          Previously viewed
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
              <a href={slide.href} className="group block no-underline">
                {slide.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={slide.imageUrl}
                    alt=""
                    className="aspect-[4/3] w-full rounded-lg object-cover"
                  />
                ) : (
                  <div className="flex aspect-[4/3] w-full items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    No image
                  </div>
                )}
                <div className="mt-3">
                  <h3 className="text-base font-medium text-foreground transition-colors group-hover:text-primary">
                    {slide.title}
                  </h3>
                  {slide.price ? (
                    <p className="mt-1 text-sm font-medium text-primary">
                      {slide.price}
                    </p>
                  ) : null}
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
