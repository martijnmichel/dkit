/** Minimal types for authoring carousel kit without installing embla. */
declare module "embla-carousel" {
  export type EmblaOptionsType = Record<string, unknown>;
  export type EmblaCarouselType = {
    scrollPrev: () => void;
    scrollNext: () => void;
    canScrollPrev: () => boolean;
    canScrollNext: () => boolean;
    on: (event: string, cb: () => void) => void;
    off: (event: string, cb: () => void) => void;
  };
}
