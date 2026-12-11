import {
  directusAssetUrl,
  directusFileId,
} from "@/lib/dkit/client";
import { getCart, getCartSettings } from "@/lib/dkit/cart";
import { moduleHref } from "@/lib/dkit/paths";
import { CartSidebarRailClient } from "./cart-sidebar-rail-client";

export async function CartSidebarRail() {
  const [cart, settings] = await Promise.all([getCart(), getCartSettings()]);
  const items = cart?.items ?? [];
  if (!items.length) return null;

  const cartPath = await moduleHref("cart");
  const lines = items.map((item) => {
    const product =
      typeof item.product === "object" ? item.product : null;
    const variant =
      item.variant && typeof item.variant === "object" ? item.variant : null;
    const unit =
      variant?.price != null
        ? Number(variant.price)
        : product?.price != null
          ? Number(product.price)
          : null;
    const imageRef =
      variant?.featured_image ?? product?.featured_image ?? null;
    const imageId = directusFileId(imageRef);
    return {
      id: item.id,
      qty: item.qty,
      title: product?.title ?? "Product",
      variantLabel: variant?.label ?? null,
      unitPrice: unit,
      imageUrl: imageId ? directusAssetUrl(imageId) : null,
    };
  });

  return (
    <CartSidebarRailClient
      cartPath={cartPath}
      items={lines}
      settings={settings}
    />
  );
}
