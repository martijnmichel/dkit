import { NextResponse } from "next/server";
import {
  PRODUCT_PAGE_BUILDER,
  getStripe,
  pageBuilderPriceId,
  publicWwwUrl,
} from "@/lib/registry/stripe";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      email?: string;
      product?: string;
    };
    const product = body.product ?? PRODUCT_PAGE_BUILDER;
    if (product !== PRODUCT_PAGE_BUILDER) {
      return NextResponse.json(
        { error: `Unknown product "${product}"` },
        { status: 400 },
      );
    }

    const stripe = getStripe();
    const www = publicWwwUrl();
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: body.email || undefined,
      customer_creation: "always",
      allow_promotion_codes: true,
      line_items: [{ price: pageBuilderPriceId(), quantity: 1 }],
      success_url: `${www}/docs/modules/page-builder/?licensed=1&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${www}/docs/modules/page-builder/?canceled=1`,
      metadata: {
        dkit_product: PRODUCT_PAGE_BUILDER,
      },
    });

    return NextResponse.json({ url: session.url, sessionId: session.id });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
