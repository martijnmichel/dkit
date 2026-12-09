import { NextResponse } from "next/server";
import { upsertLicenseFromCheckout } from "@/lib/registry/licenses";
import { PRODUCT_PAGE_BUILDER, getStripe } from "@/lib/registry/stripe";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ sessionId: string }> },
) {
  try {
    const { sessionId } = await context.params;
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.payment_status !== "paid") {
      return NextResponse.json(
        { error: "Payment not completed" },
        { status: 402 },
      );
    }

    const email =
      session.customer_details?.email ||
      session.customer_email ||
      "unknown@buyer";
    const product = session.metadata?.dkit_product || PRODUCT_PAGE_BUILDER;
    const { license, created } = await upsertLicenseFromCheckout({
      email,
      products: [product],
      stripeSessionId: session.id,
      stripeCustomerId:
        typeof session.customer === "string" ? session.customer : null,
    });

    return NextResponse.json({
      licenseKey: license.key,
      email: license.email,
      products: license.products,
      /** Product entitlement from this Checkout session (not the full key). */
      purchasedProduct: product,
      created,
      lifetime: true,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
