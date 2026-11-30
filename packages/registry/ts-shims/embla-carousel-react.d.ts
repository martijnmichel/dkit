/** Authoring stub — consumer apps install `embla-carousel-react` with carousel. */
declare module "embla-carousel-react" {
  import type { EmblaCarouselType, EmblaOptionsType } from "embla-carousel";

  export type UseEmblaCarouselType = [
    (node: HTMLElement | null) => void,
    EmblaCarouselType | undefined,
  ];

  export default function useEmblaCarousel(
    options?: EmblaOptionsType,
    plugins?: unknown[],
  ): UseEmblaCarouselType;
}
