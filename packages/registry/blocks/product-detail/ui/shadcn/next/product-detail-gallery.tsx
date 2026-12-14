"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { TransformComponent, TransformWrapper } from "react-zoom-pan-pinch";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

function ThumbStrip({
  images,
  index,
  onSelect,
  tone = "light",
}: {
  images: string[];
  index: number;
  onSelect: (i: number) => void;
  tone?: "light" | "dark";
}) {
  return (
    <ScrollArea className="w-full whitespace-nowrap">
      <div
        className="flex w-max gap-2 px-1 py-1"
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
              "relative size-14 shrink-0 overflow-hidden rounded-md border-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 sm:size-16",
              tone === "dark"
                ? "focus-visible:ring-white focus-visible:ring-offset-black"
                : "focus-visible:ring-ring focus-visible:ring-offset-background",
              i === index
                ? tone === "dark"
                  ? "border-white opacity-100"
                  : "border-primary opacity-100"
                : "border-transparent opacity-60 hover:opacity-100",
            )}
            onClick={() => onSelect(i)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt=""
              className={cn(
                "size-full rounded-md object-cover",
                tone === "dark" ? "ring-1 ring-white/20" : "ring-1 ring-border",
              )}
            />
          </button>
        ))}
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  );
}

export type ProductDetailVariantOption = {
  id: string;
  label: string;
  imageUrl?: string | null;
  availabilityLabel?: string | null;
  priceText?: string | null;
};

export function ProductDetailGallery({
  images,
  alt = "",
  variants = [],
  variantId: variantIdProp,
  onVariantChange,
}: {
  images: string[];
  alt?: string;
  variants?: ProductDetailVariantOption[];
  /** Controlled selection (product-detail + `?variant=`). */
  variantId?: string | null;
  onVariantChange?: (id: string) => void;
}) {
  const uncontrolledDefault =
    variants.find((v) => v.imageUrl)?.id ?? variants[0]?.id ?? null;
  const [uncontrolledId, setUncontrolledId] = React.useState<string | null>(
    uncontrolledDefault,
  );
  const controlled = variantIdProp !== undefined;
  const variantId = controlled ? variantIdProp : uncontrolledId;
  const setVariantId = (id: string) => {
    if (!controlled) setUncontrolledId(id);
    onVariantChange?.(id);
  };
  const selected = variants.find((v) => v.id === variantId);
  const displayImages = React.useMemo(() => {
    const out: string[] = [];
    if (selected?.imageUrl) out.push(selected.imageUrl);
    for (const url of images) {
      if (!out.includes(url)) out.push(url);
    }
    return out;
  }, [images, selected?.imageUrl]);

  const [index, setIndex] = React.useState(0);
  const [open, setOpen] = React.useState(false);
  const [api, setApi] = React.useState<CarouselApi>();

  React.useEffect(() => {
    setIndex(0);
    api?.scrollTo(0, true);
  }, [variantId, api]);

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
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setIndex((i) => (i - 1 + displayImages.length) % displayImages.length);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setIndex((i) => (i + 1) % displayImages.length);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, displayImages.length]);

  if (!displayImages.length) return null;

  const multi = displayImages.length > 1;
  const current = displayImages[index] ?? displayImages[0];

  const go = (delta: number) => {
    if (!multi) return;
    setIndex((i) => (i + delta + displayImages.length) % displayImages.length);
  };

  return (
    <div className="mb-10">
      <Carousel
        key={variantId ?? "default"}
        setApi={setApi}
        opts={{ loop: multi, watchDrag: multi }}
        className="relative w-full"
      >
        <CarouselContent>
          {displayImages.map((src, i) => (
            <CarouselItem key={`${src}-${i}`}>
              <button
                type="button"
                className="group relative block w-full overflow-hidden rounded-xl ring-1 ring-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => setOpen(true)}
                aria-label={`Open image ${i + 1} of ${displayImages.length}`}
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
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="absolute top-1/2 left-3 z-10 size-8 -translate-y-1/2 rounded-full border-border bg-background/90 shadow-sm"
              onClick={() => api?.scrollPrev()}
              aria-label="Previous image"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="absolute top-1/2 right-3 z-10 size-8 -translate-y-1/2 rounded-full border-border bg-background/90 shadow-sm"
              onClick={() => api?.scrollNext()}
              aria-label="Next image"
            >
              <ChevronRight className="size-4" />
            </Button>
          </>
        ) : null}
      </Carousel>

      {multi ? (
        <div className="mt-3">
          <ThumbStrip
            images={displayImages}
            index={index}
            onSelect={(i) => api?.scrollTo(i)}
          />
        </div>
      ) : null}

      {variants.length > 0 ? (
        <div className="mt-4" role="radiogroup" aria-label="Variants">
          <p className="mb-2 text-sm font-medium text-foreground">Variants</p>
          <div className="flex flex-wrap gap-2">
            {variants.map((v) => {
              const active = v.id === variantId;
              return (
                <button
                  key={v.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition",
                    active
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground",
                  )}
                  onClick={() => setVariantId(v.id)}

                >
                  {v.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={v.imageUrl}
                      alt=""
                      className="size-5 rounded-full object-cover ring-1 ring-border"
                    />
                  ) : null}
                  {v.label}
                </button>
              );
            })}
          </div>
          {selected?.availabilityLabel ? (
            <p className="mt-2 text-sm text-muted-foreground">
              {selected.availabilityLabel}
            </p>
          ) : null}
        </div>
      ) : null}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          className="fixed inset-0 top-0 left-0 flex h-dvh max-h-none w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 bg-black/95 p-0 text-white shadow-none ring-0 sm:max-w-none data-open:zoom-in-100 data-closed:zoom-out-100"
        >
          <DialogTitle className="sr-only">
            {alt ? `${alt} gallery` : "Product gallery"}
          </DialogTitle>

          <div className="relative flex min-h-0 flex-1 flex-col">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute top-4 right-4 z-30 size-10 rounded-full border border-white/20 bg-black/40 text-white hover:bg-black/60 hover:text-white"
              onClick={() => setOpen(false)}
              aria-label="Close gallery"
            >
              <X className="size-5" />
            </Button>

            <div className="relative min-h-0 flex-1">
              <TransformWrapper
                key={current}
                initialScale={1}
                minScale={1}
                maxScale={4}
                centerOnInit
                doubleClick={{ mode: "toggle", step: 0.7 }}
                wheel={{ step: 0.12 }}
                panning={{ velocityDisabled: true }}
              >
                <TransformComponent
                  wrapperStyle={{
                    width: "100%",
                    height: "100%",
                    overflow: "hidden",
                  }}
                  contentStyle={{
                    width: "100%",
                    height: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={current}
                    alt={alt}
                    className="max-h-full max-w-full object-contain select-none"
                    draggable={false}
                  />
                </TransformComponent>
              </TransformWrapper>

              {multi ? (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute top-1/2 left-3 z-20 size-10 -translate-y-1/2 rounded-full border border-white/25 bg-black/50 text-white hover:bg-black/70 hover:text-white sm:left-5"
                    onClick={() => go(-1)}
                    aria-label="Previous image"
                  >
                    <ChevronLeft className="size-5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute top-1/2 right-3 z-20 size-10 -translate-y-1/2 rounded-full border border-white/25 bg-black/50 text-white hover:bg-black/70 hover:text-white sm:right-5"
                    onClick={() => go(1)}
                    aria-label="Next image"
                  >
                    <ChevronRight className="size-5" />
                  </Button>
                </>
              ) : null}
            </div>

            {multi ? (
              <div className="shrink-0 border-t border-white/10 bg-black/80 px-4 py-3 sm:px-6">
                <div className="container mx-auto flex flex-col gap-2">
                  <p className="text-center text-xs text-white/70">
                    {index + 1} / {displayImages.length}
                    <span className="mx-2 text-white/30">·</span>
                    Scroll or double-click to zoom
                  </p>
                  <ThumbStrip
                    images={displayImages}
                    index={index}
                    tone="dark"
                    onSelect={setIndex}
                  />
                </div>
              </div>
            ) : (
              <p className="shrink-0 py-3 text-center text-xs text-white/70">
                Scroll or double-click to zoom
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
