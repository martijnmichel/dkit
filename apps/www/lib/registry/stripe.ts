import Stripe from "stripe";

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY is not set");
  }
  return new Stripe(key);
}

export const PRODUCT_PAGE_BUILDER = "page-builder";
export const PRODUCT_RECIPE_RESTAURANT = "recipe-restaurant";

export type DkitStripeProduct =
  | typeof PRODUCT_PAGE_BUILDER
  | typeof PRODUCT_RECIPE_RESTAURANT;

type StripeProductCatalogEntry = {
  id: DkitStripeProduct;
  title: string;
  description: string;
  priceUsd: number;
  /** Env var holding the Stripe Price id */
  priceEnv: string;
  /** Docs path for Checkout success/cancel redirects */
  docsPath: string;
  includes: string[];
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
    priceEnv: "STRIPE_PRICE_PAGE_BUILDER",
    docsPath: "/docs/modules/page-builder/",
    includes: ["page-builder", "page-renderer"],
  },
  [PRODUCT_RECIPE_RESTAURANT]: {
    id: PRODUCT_RECIPE_RESTAURANT,
    title: "Restaurant recipe",
    description:
      "Restaurant / café / bar full-site starter — menu, booking, FAQ, and contact.",
    priceUsd: 79,
    priceEnv: "STRIPE_PRICE_RECIPE_RESTAURANT",
    docsPath: "/docs/recipes/restaurant/",
    includes: ["restaurant"],
  },
};

export function isDkitStripeProduct(id: string): id is DkitStripeProduct {
  return id in STRIPE_PRODUCT_CATALOG;
}

export function priceIdForProduct(product: DkitStripeProduct): string {
  const entry = STRIPE_PRODUCT_CATALOG[product];
  const id = process.env[entry.priceEnv];
  if (!id) {
    throw new Error(`${entry.priceEnv} is not set`);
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
