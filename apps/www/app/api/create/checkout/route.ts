import { NextResponse } from "next/server";
import {
  getStripe,
  isDkitStripeProduct,
  priceIdForProduct,
  publicWwwUrl,
  STRIPE_PRODUCT_CATALOG,
  type DkitStripeProduct,
} from "@/lib/registry/stripe";
import { getRecipe, isPremiumRecipe } from "@/lib/recipes";

export const runtime = "nodejs";

function productForRecipe(recipeId: string): DkitStripeProduct | null {
  const recipe = getRecipe(recipeId);
  if (!recipe || !isPremiumRecipe(recipe)) return null;
  const product = recipe.access?.product;
  if (product && isDkitStripeProduct(product)) return product;
  if (recipeId === "restaurant") return "recipe-restaurant";
  return null;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      email?: string;
      product?: string;
      recipeId?: string;
      returnPath?: string;
    };

    let productId: DkitStripeProduct | null = null;
    if (body.product && isDkitStripeProduct(body.product)) {
      productId = body.product;
    } else if (body.recipeId) {
      productId = productForRecipe(body.recipeId);
    }
    if (!productId) {
      return NextResponse.json(
        { error: "Unknown or free recipe — no checkout needed" },
        { status: 400 },
      );
    }

    const catalog = STRIPE_PRODUCT_CATALOG[productId];
    const stripe = getStripe();
    const www = publicWwwUrl();
    const returnPath = (body.returnPath || "/create/").startsWith("/")
      ? body.returnPath || "/create/"
      : "/create/";
    const returnUrl = new URL(returnPath, www);
    const successUrl = new URL(returnUrl);
    successUrl.searchParams.set("licensed", "1");
    successUrl.searchParams.set("session_id", "{CHECKOUT_SESSION_ID}");
    const cancelUrl = new URL(returnUrl);
    cancelUrl.searchParams.set("canceled", "1");

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: body.email || undefined,
      customer_creation: "always",
      allow_promotion_codes: true,
      line_items: [{ price: priceIdForProduct(productId), quantity: 1 }],
      // Stripe replaces the literal {CHECKOUT_SESSION_ID} in the URL template
      success_url: successUrl
        .toString()
        .replace(/%7BCHECKOUT_SESSION_ID%7D/gi, "{CHECKOUT_SESSION_ID}"),
      cancel_url: cancelUrl.toString(),
      metadata: {
        dkit_product: productId,
        dkit_create: "1",
      },
    });

    return NextResponse.json({
      url: session.url,
      sessionId: session.id,
      product: catalog.id,
      title: catalog.title,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
