import Stripe from "stripe";

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY is not set");
  }
  return new Stripe(key);
}

export function pageBuilderPriceId(): string {
  const id = process.env.STRIPE_PRICE_PAGE_BUILDER;
  if (!id) {
    throw new Error("STRIPE_PRICE_PAGE_BUILDER is not set");
  }
  return id;
}

export const PRODUCT_PAGE_BUILDER = "page-builder";

export function publicWwwUrl(): string {
  return (
    process.env.PUBLIC_WWW_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://dkit.run"
  ).replace(/\/$/, "");
}
