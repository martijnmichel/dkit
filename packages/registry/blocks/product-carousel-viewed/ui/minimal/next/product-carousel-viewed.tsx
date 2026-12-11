import {
  ProductCarouselViewedClient,
  ProductViewedTracker,
} from "./product-carousel-viewed-client";

export { ProductViewedTracker };

export function ProductCarouselViewed({
  excludeId,
}: {
  excludeId?: string;
}) {
  return <ProductCarouselViewedClient excludeId={excludeId} />;
}
