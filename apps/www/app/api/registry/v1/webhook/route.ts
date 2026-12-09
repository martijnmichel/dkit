import { NextResponse } from "next/server";
import { sendLicenseKeyEmail } from "@/lib/registry/email";
import {
  touchLicenseEmailed,
  upsertLicenseFromCheckout,
} from "@/lib/registry/licenses";
import { PRODUCT_PAGE_BUILDER, getStripe } from "@/lib/registry/stripe";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "STRIPE_WEBHOOK_SECRET is not set" },
      { status: 500 },
    );
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json(
      { error: "Missing stripe-signature" },
      { status: 400 },
    );
  }

  const raw = await request.text();
  let event;
  try {
    event = stripe.webhooks.constructEvent(raw, signature, secret);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: `Webhook signature: ${message}` },
      { status: 400 },
    );
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as {
      id: string;
      customer_email?: string | null;
      customer_details?: { email?: string | null } | null;
      customer?: string | null;
      metadata?: Record<string, string> | null;
      payment_status?: string;
    };

    if (
      session.payment_status === "paid" ||
      session.payment_status === "no_payment_required"
    ) {
      const product = session.metadata?.dkit_product || PRODUCT_PAGE_BUILDER;
      const email =
        session.customer_details?.email ||
        session.customer_email ||
        "unknown@buyer";
      const { license, created } = await upsertLicenseFromCheckout({
        email,
        products: [product],
        stripeSessionId: session.id,
        stripeCustomerId:
          typeof session.customer === "string" ? session.customer : null,
      });
      console.log(
        `${created ? "Minted" : "Updated"} lifetime key for ${email} products=[${license.products.join(",")}] key=${license.key.slice(0, 12)}…`,
      );

      // Purchase email once per new key (upgrades can re-send if never emailed).
      if (created || !license.lastEmailedAt) {
        const mailed = await sendLicenseKeyEmail(license, "purchase", {
          purchasedProduct: product,
        });
        if (mailed.sent) {
          await touchLicenseEmailed(license.key);
          console.log(`License email sent to ${email} id=${mailed.id ?? "—"}`);
        } else {
          console.warn(`License email not sent (${mailed.reason})`, mailed);
        }
      }
    }
  }

  return NextResponse.json({ received: true });
}
