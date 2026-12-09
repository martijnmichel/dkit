import { NextResponse } from "next/server";
import {
  PRODUCT_PAGE_BUILDER,
  getStripe,
  isDkitStripeProduct,
  priceIdForProduct,
  publicWwwUrl,
  STRIPE_PRODUCT_CATALOG,
} from "@/lib/registry/stripe";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      email?: string;
      product?: string;
    };
    const productId = body.product ?? PRODUCT_PAGE_BUILDER;
    if (!isDkitStripeProduct(productId)) {
      return NextResponse.json(
        { error: `Unknown product "${productId}"` },
        { status: 400 },
      );
    }

    const catalog = STRIPE_PRODUCT_CATALOG[productId];
    const stripe = getStripe();
    const www = publicWwwUrl();
    const docs = `${www}${catalog.docsPath}`;
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: body.email || undefined,
      customer_creation: "always",
      allow_promotion_codes: true,
      line_items: [{ price: priceIdForProduct(productId), quantity: 1 }],
      success_url: `${docs}?licensed=1&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${docs}?canceled=1`,
      metadata: {
        dkit_product: productId,
      },
    });

    return NextResponse.json({ url: session.url, sessionId: session.id });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
