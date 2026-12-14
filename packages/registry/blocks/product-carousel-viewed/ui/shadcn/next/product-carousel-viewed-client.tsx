"use client";

import { useEffect, useState } from "react";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { ProductCard } from "@/components/dkit/products/card";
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
      <div className="container mx-auto mb-8 px-6">
        <div className="dkit-shell--narrow mx-auto">
        <h2 className="font-heading text-2xl font-semibold tracking-tight text-foreground">
          Previously viewed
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
                  priceText={slide.price}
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
