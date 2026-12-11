"use client";

import * as React from "react";
import { X } from "lucide-react";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from "@/components/ui/carousel";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ProductDetailGallery({
  images,
  alt = "",
}: {
  images: string[];
  alt?: string;
}) {
  const [index, setIndex] = React.useState(0);
  const [open, setOpen] = React.useState(false);
  const [api, setApi] = React.useState<CarouselApi>();
  const [lightboxApi, setLightboxApi] = React.useState<CarouselApi>();

  React.useEffect(() => {
    if (!api) return;
    const onSelect = () => setIndex(api.selectedScrollSnap());
    onSelect();
    api.on("select", onSelect);
    api.on("reInit", onSelect);
    return () => {
      api.off("select", onSelect);
      api.off("reInit", onSelect);
    };
  }, [api]);

  React.useEffect(() => {
    if (!lightboxApi) return;
    const onSelect = () => setIndex(lightboxApi.selectedScrollSnap());
    lightboxApi.on("select", onSelect);
    return () => {
      lightboxApi.off("select", onSelect);
    };
  }, [lightboxApi]);

  React.useEffect(() => {
    if (!open || !lightboxApi) return;
    lightboxApi.scrollTo(index, true);
    // Only sync when the lightbox opens — in-lightbox nav updates index via select.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, lightboxApi]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        lightboxApi?.scrollPrev();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        lightboxApi?.scrollNext();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, lightboxApi]);

  if (!images.length) return null;

  const multi = images.length > 1;

  return (
    <div className="mb-10">
      <Carousel
        setApi={setApi}
        opts={{ loop: multi, watchDrag: multi }}
        className="relative w-full"
      >
        <CarouselContent>
          {images.map((src, i) => (
            <CarouselItem key={`${src}-${i}`}>
              <button
                type="button"
                className="group relative block w-full overflow-hidden rounded-xl ring-1 ring-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => setOpen(true)}
                aria-label={`Open image ${i + 1} of ${images.length}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={src}
                  alt={alt}
                  className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                />
                <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/40 to-transparent px-4 py-3 text-left text-xs font-medium text-white opacity-0 transition group-hover:opacity-100">
                  Click to enlarge
                </span>
              </button>
            </CarouselItem>
          ))}
        </CarouselContent>
        {multi ? (
          <>
            <CarouselPrevious className="left-3 border-border bg-background/90 shadow-sm" />
            <CarouselNext className="right-3 border-border bg-background/90 shadow-sm" />
          </>
        ) : null}
      </Carousel>

      {multi ? (
        <div
          className="mt-3 -mx-1 flex gap-2 overflow-x-auto px-1 py-1"
          role="tablist"
          aria-label="Product images"
        >
          {images.map((src, i) => (
            <button
              key={`thumb-${src}-${i}`}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Show image ${i + 1}`}
              className={cn(
                "relative size-16 shrink-0 overflow-hidden rounded-md border-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:size-20",
                i === index
                  ? "border-primary opacity-100"
                  : "border-transparent opacity-70 hover:opacity-100",
              )}
              onClick={() => api?.scrollTo(i)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt=""
                className="size-full rounded-[0.25rem] object-cover ring-1 ring-border"
              />
            </button>
          ))}
        </div>
      ) : null}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          className="max-h-[95vh] w-[min(96vw,56rem)] gap-0 overflow-hidden border-none bg-black p-0 text-white sm:max-w-4xl"
        >
          <DialogTitle className="sr-only">
            {alt ? `${alt} gallery` : "Product gallery"}
          </DialogTitle>
          <div className="relative">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute top-3 right-3 z-20 text-white hover:bg-white/15 hover:text-white"
              onClick={() => setOpen(false)}
              aria-label="Close gallery"
            >
              <X className="size-5" />
            </Button>

            <Carousel
              setApi={setLightboxApi}
              opts={{ loop: multi, startIndex: index }}
              className="w-full"
            >
              <CarouselContent>
                {images.map((src, i) => (
                  <CarouselItem key={`lightbox-${src}-${i}`}>
                    <div className="flex max-h-[85vh] items-center justify-center bg-black p-4 sm:p-8">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={alt}
                        className="max-h-[80vh] w-auto max-w-full object-contain"
                      />
                    </div>
                  </CarouselItem>
                ))}
              </CarouselContent>
              {multi ? (
                <>
                  <CarouselPrevious className="left-3 border-white/20 bg-black/50 text-white hover:bg-black/70 hover:text-white" />
                  <CarouselNext className="right-3 border-white/20 bg-black/50 text-white hover:bg-black/70 hover:text-white" />
                </>
              ) : null}
            </Carousel>

            {multi ? (
              <p className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-xs text-white/90">
                {index + 1} / {images.length}
              </p>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
