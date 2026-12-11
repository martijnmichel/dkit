export type CartStatus = "open" | "converted" | "abandoned";

export type CartItemProduct = {
  id: string;
  title: string;
  slug: string;
  price?: number | null;
  price_label?: string | null;
};

export type CartItemVariant = {
  id: string;
  label: string;
  price?: number | null;
  price_label?: string | null;
  sku?: string | null;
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

export type DirectusSchema = {
  carts: Cart[];
  cart_items: CartItem[];
  orders: Record<string, unknown>[];
  order_items: Record<string, unknown>[];
};
