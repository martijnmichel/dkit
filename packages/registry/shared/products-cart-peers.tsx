/**
 * Stub peers for products ↔ cart integration.
 * When only the products module is installed, CLI copies this file
 * as `lib/dkit/products-cart-peers.tsx`. When the cart module is also
 * installed, CLI overwrites this with real cart bindings.
 */

export function CartAddButton(
  _props: { productId: string; variants?: Array<{ id: string; label: string }> },
) {
  return null;
}

export const cartInstalled = false;
