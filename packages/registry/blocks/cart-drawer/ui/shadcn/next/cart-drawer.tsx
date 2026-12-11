import { getCart } from "@/lib/dkit/cart";
import { moduleHref } from "@/lib/dkit/paths";
import { CartDrawerClient } from "./cart-drawer-client";

export async function CartDrawer() {
  const cart = await getCart();
  const cartPath = await moduleHref("cart");
  const items = (cart?.items ?? []).map((item) => {
    const product =
      typeof item.product === "object" ? item.product : null;
    const variant =
      item.variant && typeof item.variant === "object" ? item.variant : null;
    return {
      id: item.id,
      qty: item.qty,
      title: product?.title ?? "Product",
      variantLabel: variant?.label ?? null,
    };
  });
  const count = items.reduce((n, i) => n + i.qty, 0);

  return (
    <CartDrawerClient cartPath={cartPath} count={count} items={items} />
  );
}
