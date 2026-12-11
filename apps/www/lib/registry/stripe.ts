import Stripe from "stripe";

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY is not set");
  }
  return new Stripe(key);
}

/** Price ids are public (Checkout embeds them). Only STRIPE_SECRET_KEY is secret. */
function stripeLivemode(): boolean {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  if (key.startsWith("sk_live_") || key.startsWith("rk_live_")) return true;
  if (key.startsWith("sk_test_") || key.startsWith("rk_test_")) return false;
  // Sandbox / unknown — treat as test
  return false;
}

export const PRODUCT_PAGE_BUILDER = "page-builder";
export const PRODUCT_CART = "cart";
export const PRODUCT_RECIPE_RESTAURANT = "recipe-restaurant";

export type DkitStripeProduct =
  | typeof PRODUCT_PAGE_BUILDER
  | typeof PRODUCT_CART
  | typeof PRODUCT_RECIPE_RESTAURANT;

type StripeProductCatalogEntry = {
  id: DkitStripeProduct;
  title: string;
  description: string;
  priceUsd: number;
  /** Docs path for Checkout success/cancel redirects */
  docsPath: string;
  includes: string[];
  /** Kurbo sandbox / test mode */
  testPriceId: string;
  /** Kurbo live mode */
  livePriceId: string;
};

export const STRIPE_PRODUCT_CATALOG: Record<
  DkitStripeProduct,
  StripeProductCatalogEntry
> = {
  [PRODUCT_PAGE_BUILDER]: {
    id: PRODUCT_PAGE_BUILDER,
    title: "Dynamic Page Builder",
    description:
      "Composable Directus pages with M2A blocks and the page-renderer UI.",
    priceUsd: 99,
    docsPath: "/docs/modules/page-builder/",
    includes: ["page-builder", "page-renderer"],
    testPriceId: "price_1Uhmi72SDcqEFoN0eWBeUr12",
    livePriceId: "price_1UhnK4E5Bfi1psJZmKPyA8vH",
  },
  [PRODUCT_CART]: {
    id: PRODUCT_CART,
    title: "Cart",
    description:
      "Guest cart, order inbox, shipping/tax settings, and cart UI blocks.",
    priceUsd: 99,
    docsPath: "/docs/modules/cart/",
    includes: [
      "cart",
      "cart-page",
      "cart-drawer",
      "cart-sidebar-rail",
      "cart-add-button",
    ],
    testPriceId: "price_1UlSDk2SDcqEFoN00VBjrBhw",
    livePriceId: "price_1UlSHZE5Bfi1psJZ15kFVECd",
  },
  [PRODUCT_RECIPE_RESTAURANT]: {
    id: PRODUCT_RECIPE_RESTAURANT,
    title: "Restaurant recipe",
    description:
      "Restaurant / café / bar full-site starter — menu, booking, FAQ, and contact.",
    priceUsd: 79,
    docsPath: "/docs/recipes/restaurant/",
    includes: ["restaurant"],
    testPriceId: "price_1UkjO22SDcqEFoN0Yuskkeyf",
    livePriceId: "price_1UkjO8E5Bfi1psJZ1dP9NPbI",
  },
};

export function isDkitStripeProduct(id: string): id is DkitStripeProduct {
  return id in STRIPE_PRODUCT_CATALOG;
}

export function priceIdForProduct(product: DkitStripeProduct): string {
  const entry = STRIPE_PRODUCT_CATALOG[product];
  const id = stripeLivemode() ? entry.livePriceId : entry.testPriceId;
  if (!id) {
    throw new Error(
      `Stripe price missing for ${product} (${stripeLivemode() ? "live" : "test"})`,
    );
  }
  return id;
}

/** @deprecated Prefer priceIdForProduct(PRODUCT_PAGE_BUILDER) */
export function pageBuilderPriceId(): string {
  return priceIdForProduct(PRODUCT_PAGE_BUILDER);
}

export function publicWwwUrl(): string {
  return (
    process.env.PUBLIC_WWW_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://dkit.run"
  ).replace(/\/$/, "");
}
