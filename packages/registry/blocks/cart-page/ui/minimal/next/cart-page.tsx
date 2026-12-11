import { getCart, getCartSettings } from "@/lib/dkit/cart";
import { cartLineView } from "@/lib/dkit/cart.types";
import { moduleHref } from "@/lib/dkit/paths";
import { ProductCarouselRecommended } from "@/components/dkit/products/carousel-recommended";
import { ProductCarouselViewed } from "@/components/dkit/products/carousel-viewed";
import { CartPageClient } from "./cart-page-client";

export async function CartPage() {
  const [cart, settings] = await Promise.all([getCart(), getCartSettings()]);
  const productsPath = await moduleHref("products");
  const items = (cart?.items ?? []).map(cartLineView);

  const excludeIds = items
    .map((item) => item.productId)
    .filter((id): id is string => Boolean(id));

  const recommended = await ProductCarouselRecommended({
    excludeId: excludeIds,
    eyebrow: "Keep shopping",
    title: "Recommended for you",
  });

  return (
    <>
      <div className="container px-6 py-16 sm:py-20">
        <header className="mb-10">
          <p className="mb-3 text-xs font-medium tracking-[0.2em] text-primary uppercase">
            Shop
          </p>
          <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Your cart
          </h1>
        </header>

        <CartPageClient
          items={items}
          productsPath={productsPath}
          settings={settings}
        />
      </div>

      {recommended}
      <ProductCarouselViewed excludeId={excludeIds[0]} />
    </>
  );
}
