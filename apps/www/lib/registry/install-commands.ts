import {
  PRODUCT_CART,
  PRODUCT_PAGE_BUILDER,
  PRODUCT_RECIPE_RESTAURANT,
  STRIPE_PRODUCT_CATALOG,
  isDkitStripeProduct,
} from "@/lib/registry/stripe";

/** Consumer-facing CLI — prefer npx so a global install is not required. */
export const DKIT_NPX = "npx @kurbo/dkit";

export function loginCommand(licenseKey?: string): string {
  return licenseKey
    ? `${DKIT_NPX} login --key ${licenseKey}`
    : `${DKIT_NPX} login`;
}

export function recoverCommand(): string {
  return `${DKIT_NPX} license recover`;
}

/**
 * Post-purchase install snippet for the product just bought (or a fallback).
 */
export function installCommandsForProduct(
  product: string | undefined,
  licenseKey?: string,
): string {
  const login = loginCommand(licenseKey);
  if (product === PRODUCT_RECIPE_RESTAURANT) {
    return `${login}
${DKIT_NPX} create restaurant my-restaurant`;
  }
  if (product === PRODUCT_PAGE_BUILDER) {
    return `${login}
${DKIT_NPX} add page-builder --seed`;
  }
  if (product === PRODUCT_CART) {
    return `${login}
${DKIT_NPX} add cart --seed`;
  }
  if (product && isDkitStripeProduct(product)) {
    const docs = STRIPE_PRODUCT_CATALOG[product].docsPath;
    return `${login}
# See ${docs}`;
  }
  return `${login}
${DKIT_NPX} add <module> --seed`;
}
