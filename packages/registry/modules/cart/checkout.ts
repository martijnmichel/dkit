"use server";

import { getCart, type CheckoutResult } from "./lib";
// import { createOrderFromCart } from "./lib";

/**
 * Checkout entry point — wire your PSP or inbox helper here.
 * Cart page always calls this action.
 */
export async function checkoutAction(): Promise<CheckoutResult> {
  const cart = await getCart();
  if (!cart?.items?.length) return { status: "empty" };

  // Extend here — e.g. Stripe Checkout Session, then markCartConverted.
  // await createOrderFromCart(cart, { name, email });

  return { status: "noop" };
}
