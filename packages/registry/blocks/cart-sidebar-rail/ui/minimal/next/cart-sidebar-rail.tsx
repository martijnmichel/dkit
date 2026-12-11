import {
  directusAssetUrl,
  directusFileId,
} from "@/lib/dkit/client";
import { getCart, getCartSettings } from "@/lib/dkit/cart";
import { cartItemImageRef, cartLineView } from "@/lib/dkit/cart.types";
import { moduleHref } from "@/lib/dkit/paths";
import { CartSidebarRailClient } from "./cart-sidebar-rail-client";

export async function CartSidebarRail() {
  const [cart, settings] = await Promise.all([getCart(), getCartSettings()]);
  const cartPath = await moduleHref("cart");
  const lines = (cart?.items ?? []).map((item) => {
    const line = cartLineView(item);
    const imageId = directusFileId(cartItemImageRef(item));
    return {
      ...line,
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
