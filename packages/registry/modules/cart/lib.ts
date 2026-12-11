"use server";

import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  createItem,
  getDirectusServer,
  queryFailed,
  readItems,
  updateItem,
  deleteItem,
} from "@/lib/dkit/client";
import { collections } from "@/lib/dkit/config";
import type {
  Cart,
  CartItem,
  CheckoutResult,
  OrderCustomer,
} from "./types";

export type {
  Cart,
  CartItem,
  CartItemProduct,
  CartItemVariant,
  CartStatus,
  CheckoutResult,
  OrderCustomer,
} from "./types";

/** Cookie name — not exported (Next "use server" allows async fn exports only). */
const CART_COOKIE = "dkit_cart_token";
const CART_TTL_DAYS = 30;

const CART_FIELDS = [
  "id",
  "token",
  "status",
  "expires_at",
  {
    items: [
      "id",
      "qty",
      {
        product: ["id", "title", "slug", "price", "price_label"],
      },
      {
        variant: ["id", "label", "price", "price_label", "sku"],
      },
    ],
  },
] as const;

async function readCartToken(): Promise<string | undefined> {
  const jar = await cookies();
  return jar.get(CART_COOKIE)?.value;
}

async function writeCartToken(token: string): Promise<void> {
  const jar = await cookies();
  jar.set(CART_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: CART_TTL_DAYS * 24 * 60 * 60,
  });
}

async function clearCartToken(): Promise<void> {
  const jar = await cookies();
  jar.delete(CART_COOKIE);
}

function expiresAt(): string {
  const d = new Date();
  d.setDate(d.getDate() + CART_TTL_DAYS);
  return d.toISOString();
}

function productIdOf(item: CartItem): string | null {
  if (!item.product) return null;
  return typeof item.product === "object" ? item.product.id : item.product;
}

function variantIdOf(item: CartItem): string | null {
  if (item.variant == null) return null;
  return typeof item.variant === "object" ? item.variant.id : item.variant;
}

export async function getCart(): Promise<Cart | null> {
  const client = getDirectusServer();
  if (!client || !collections.carts) return null;
  const token = await readCartToken();
  if (!token) return null;
  try {
    const rows = await client.request(
      readItems(collections.carts, {
        filter: {
          _and: [
            { token: { _eq: token } },
            { status: { _eq: "open" } },
          ],
        },
        fields: [...CART_FIELDS],
        limit: 1,
      }),
    );
    return (rows[0] as Cart) ?? null;
  } catch (err) {
    queryFailed("getCart failed", err);
    return null;
  }
}

export async function getOrCreateCart(): Promise<Cart | null> {
  const existing = await getCart();
  if (existing) return existing;

  const client = getDirectusServer();
  if (!client || !collections.carts) {
    queryFailed(
      "collections.carts missing or DIRECTUS_TOKEN unset — re-run `dkit add cart` and set DIRECTUS_TOKEN",
    );
    return null;
  }

  const token = randomUUID();
  try {
    const created = (await client.request(
      createItem(collections.carts, {
        token,
        status: "open",
        expires_at: expiresAt(),
      }),
    )) as Cart;
    await writeCartToken(token);
    return { ...created, items: [] };
  } catch (err) {
    queryFailed("getOrCreateCart failed", err);
    return null;
  }
}

export async function addCartItem(input: {
  productId: string;
  variantId?: string | null;
  qty?: number;
}): Promise<{ ok: true; cart: Cart | null } | { ok: false; error: string }> {
  const qty = Math.max(1, input.qty ?? 1);
  const cart = await getOrCreateCart();
  if (!cart) return { ok: false, error: "Could not open cart" };
  const client = getDirectusServer();
  if (!client || !collections.cart_items) {
    return { ok: false, error: "Cart not configured" };
  }

  try {
    const existing = (cart.items ?? []).find(
      (item) =>
        productIdOf(item) === input.productId &&
        (variantIdOf(item) ?? null) === (input.variantId ?? null),
    );

    if (existing) {
      await client.request(
        updateItem(collections.cart_items, existing.id, {
          qty: existing.qty + qty,
        }),
      );
    } else {
      await client.request(
        createItem(collections.cart_items, {
          cart: cart.id,
          product: input.productId,
          variant: input.variantId ?? null,
          qty,
        }),
      );
    }
    return { ok: true, cart: await getCart() };
  } catch (err) {
    queryFailed("addCartItem failed", err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not add item",
    };
  }
}

export async function updateCartItemQty(
  itemId: string,
  qty: number,
): Promise<{ ok: true; cart: Cart | null } | { ok: false; error: string }> {
  const client = getDirectusServer();
  if (!client || !collections.cart_items) {
    return { ok: false, error: "Cart not configured" };
  }
  try {
    if (qty < 1) {
      await client.request(deleteItem(collections.cart_items, itemId));
    } else {
      await client.request(
        updateItem(collections.cart_items, itemId, { qty }),
      );
    }
    return { ok: true, cart: await getCart() };
  } catch (err) {
    queryFailed("updateCartItemQty failed", err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not update item",
    };
  }
}

export async function removeCartItem(
  itemId: string,
): Promise<{ ok: true; cart: Cart | null } | { ok: false; error: string }> {
  return updateCartItemQty(itemId, 0);
}

export async function markCartConverted(cartId: string): Promise<void> {
  const client = getDirectusServer();
  if (!client || !collections.carts) return;
  try {
    await client.request(
      updateItem(collections.carts, cartId, { status: "converted" }),
    );
    await clearCartToken();
  } catch (err) {
    queryFailed("markCartConverted failed", err);
  }
}

const orderSchema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email().max(200),
  phone: z.string().max(40).optional(),
  notes: z.string().max(5000).optional(),
  locale: z.string().max(16).optional(),
});

function unitPrice(item: CartItem): number | null {
  if (item.variant && typeof item.variant === "object") {
    if (item.variant.price != null) return Number(item.variant.price);
  }
  if (item.product && typeof item.product === "object") {
    if (item.product.price != null) return Number(item.product.price);
  }
  return null;
}

/** Optional inbox helper — call from checkoutAction when you want Directus orders. */
export async function createOrderFromCart(
  cart: Cart,
  customer: OrderCustomer,
): Promise<{ ok: true; orderId?: string } | { ok: false; error: string }> {
  const parsed = orderSchema.safeParse(customer);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }
  const client = getDirectusServer();
  if (!client || !collections.orders || !collections.order_items) {
    return { ok: false, error: "Orders not configured" };
  }
  const items = cart.items ?? [];
  if (!items.length) return { ok: false, error: "Cart is empty" };

  try {
    const order = (await client.request(
      createItem(collections.orders, {
        status: "new",
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone ?? null,
        notes: parsed.data.notes ?? null,
        locale: parsed.data.locale ?? null,
        cart: cart.id,
        received_at: new Date().toISOString(),
      }),
    )) as { id?: string };

    let sort = 1;
    for (const item of items) {
      const product =
        typeof item.product === "object" ? item.product : null;
      const variant =
        item.variant && typeof item.variant === "object" ? item.variant : null;
      await client.request(
        createItem(collections.order_items, {
          order: order.id,
          product: product?.id ?? null,
          product_title: product?.title ?? "Product",
          variant_label: variant?.label ?? null,
          sku: variant?.sku ?? null,
          unit_price: unitPrice(item),
          qty: item.qty,
          sort: sort++,
        }),
      );
    }

    await markCartConverted(cart.id);
    return { ok: true, orderId: order.id };
  } catch (err) {
    queryFailed("createOrderFromCart failed", err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Order failed",
    };
  }
}
