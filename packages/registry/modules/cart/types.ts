export type CartStatus = "open" | "converted" | "abandoned";

export type CartItemProduct = {
  id: string;
  title: string;
  slug: string;
  price?: number | null;
  price_label?: string | null;
  featured_image?: string | { id: string } | null;
};

export type CartItemVariant = {
  id: string;
  label: string;
  price?: number | null;
  price_label?: string | null;
  sku?: string | null;
  featured_image?: string | { id: string } | null;
};

export type CartItem = {
  id: string;
  qty: number;
  product: string | CartItemProduct;
  variant?: string | CartItemVariant | null;
};

export type Cart = {
  id: string;
  token: string;
  status: CartStatus;
  expires_at?: string | null;
  items?: CartItem[] | null;
};

export type OrderCustomer = {
  name: string;
  email: string;
  phone?: string;
  notes?: string;
  locale?: string;
};

export type CheckoutResult =
  | { status: "noop" }
  | { status: "empty" }
  | { status: "ok" }
  | { status: "redirect"; url: string }
  | { status: "error"; message: string };

/** Shop commerce singleton — not site brand settings. */
export type CartSettings = {
  currency: string;
  prices_include_tax: boolean;
  default_tax_rate: number;
  shipping_flat: number | null;
  free_shipping_from: number | null;
  min_order_total: number | null;
};

export type CartTotals = {
  currency: string;
  itemCount: number;
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
  freeShippingApplied: boolean;
  belowMinOrder: boolean;
};

export type CartLineMoney = {
  qty: number;
  unitPrice: number | null;
};

/** Flattened cart line for UI blocks (page / drawer / rail). */
export type CartLineView = {
  id: string;
  qty: number;
  title: string;
  variantLabel: string | null;
  unitPrice: number | null;
  priceLabel: string | null;
  productId: string | null;
};

export const DEFAULT_CART_SETTINGS: CartSettings = {
  currency: "EUR",
  prices_include_tax: true,
  default_tax_rate: 21,
  shipping_flat: 4.95,
  free_shipping_from: 50,
  min_order_total: null,
};

export type DirectusSchema = {
  cart_settings: CartSettings;
  carts: Cart[];
  cart_items: CartItem[];
  orders: Record<string, unknown>[];
  order_items: Record<string, unknown>[];
};

export function unitPriceOf(item: CartItem): number | null {
  if (item.variant && typeof item.variant === "object") {
    if (item.variant.price != null) return Number(item.variant.price);
  }
  if (item.product && typeof item.product === "object") {
    if (item.product.price != null) return Number(item.product.price);
  }
  return null;
}

export function cartItemProduct(
  item: CartItem,
): CartItemProduct | null {
  return typeof item.product === "object" ? item.product : null;
}

export function cartItemVariant(
  item: CartItem,
): CartItemVariant | null {
  return item.variant && typeof item.variant === "object" ? item.variant : null;
}

/** Featured image file ref — variant wins over product. */
export function cartItemImageRef(
  item: CartItem,
): string | { id: string } | null {
  const variant = cartItemVariant(item);
  const product = cartItemProduct(item);
  return variant?.featured_image ?? product?.featured_image ?? null;
}

export function cartLineView(item: CartItem): CartLineView {
  const product = cartItemProduct(item);
  const variant = cartItemVariant(item);
  return {
    id: item.id,
    qty: item.qty,
    title: product?.title ?? "Product",
    variantLabel: variant?.label ?? null,
    unitPrice: unitPriceOf(item),
    priceLabel: variant?.price_label ?? product?.price_label ?? null,
    productId: product?.id ?? null,
  };
}

/** Stable key so clients can sync after `router.refresh()`. */
export function cartLinesSignature(
  items: Array<{ id: string; qty: number }>,
): string {
  return items.map((item) => `${item.id}:${item.qty}`).join("|");
}

export function formatCartMoney(
  amount: number,
  currency = "EUR",
  locale = "en-GB",
): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currency || "EUR",
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Totals from line prices + cart_settings (shipping / tax / free-shipping). */
export function computeCartTotals(
  lines: CartLineMoney[],
  settings: CartSettings = DEFAULT_CART_SETTINGS,
): CartTotals {
  const currency = settings.currency || "EUR";
  const itemCount = lines.reduce((n, line) => n + Math.max(0, line.qty), 0);
  const subtotal = roundMoney(
    lines.reduce((sum, line) => {
      if (line.unitPrice == null || line.qty < 1) return sum;
      return sum + Number(line.unitPrice) * line.qty;
    }, 0),
  );

  const rate = Math.max(0, Number(settings.default_tax_rate) || 0);
  let tax = 0;
  if (rate > 0) {
    if (settings.prices_include_tax) {
      tax = roundMoney(subtotal - subtotal / (1 + rate / 100));
    } else {
      tax = roundMoney(subtotal * (rate / 100));
    }
  }

  const flat =
    settings.shipping_flat == null ? 0 : Math.max(0, Number(settings.shipping_flat));
  const freeFrom =
    settings.free_shipping_from == null
      ? null
      : Number(settings.free_shipping_from);
  const freeShippingApplied =
    freeFrom != null && Number.isFinite(freeFrom) && subtotal >= freeFrom;
  const shipping = freeShippingApplied ? 0 : roundMoney(flat);

  const merchandise = settings.prices_include_tax
    ? subtotal
    : roundMoney(subtotal + tax);
  const total = roundMoney(merchandise + shipping);

  const minOrder =
    settings.min_order_total == null
      ? null
      : Number(settings.min_order_total);
  const belowMinOrder =
    minOrder != null && Number.isFinite(minOrder) && total < minOrder;

  return {
    currency,
    itemCount,
    subtotal,
    shipping,
    tax,
    total,
    freeShippingApplied,
    belowMinOrder,
  };
}

export function computeCartTotalsFromItems(
  items: CartItem[] | null | undefined,
  settings: CartSettings = DEFAULT_CART_SETTINGS,
): CartTotals {
  return computeCartTotals(
    (items ?? []).map((item) => ({
      qty: item.qty,
      unitPrice: unitPriceOf(item),
    })),
    settings,
  );
}
