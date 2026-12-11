import { getCart, getCartSettings } from "@/lib/dkit/cart";
import { moduleHref } from "@/lib/dkit/paths";
import { CartDrawerClient } from "./cart-drawer-client";

export async function CartDrawer() {
  const [cart, settings] = await Promise.all([getCart(), getCartSettings()]);
  const cartPath = await moduleHref("cart");
  const items = (cart?.items ?? []).map((item) => {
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
    return {
      id: item.id,
      qty: item.qty,
      title: product?.title ?? "Product",
      variantLabel: variant?.label ?? null,
      unitPrice: unit,
    };
  });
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
