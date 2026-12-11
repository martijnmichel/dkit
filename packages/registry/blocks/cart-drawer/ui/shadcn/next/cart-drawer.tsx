import { getCart, getCartSettings } from "@/lib/dkit/cart";
import { cartLineView } from "@/lib/dkit/cart.types";
import { moduleHref } from "@/lib/dkit/paths";
import { CartDrawerClient } from "./cart-drawer-client";

export async function CartDrawer() {
  const [cart, settings] = await Promise.all([getCart(), getCartSettings()]);
  const cartPath = await moduleHref("cart");
  const items = (cart?.items ?? []).map(cartLineView);
  const count = items.reduce((n, i) => n + i.qty, 0);

  return (
    <CartDrawerClient
      cartPath={cartPath}
      count={count}
      items={items}
      settings={settings}
    />
  );
}
