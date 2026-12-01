import {
  findLicenseByEmail,
  normalizeEmail,
  touchLicenseEmailed,
} from "./licenses";
import { sendLicenseKeyEmail } from "./email";
import { getStripe } from "./stripe";

const RECOVER_COOLDOWN_MS = 2 * 60 * 1000;
const recentByEmail = new Map<string, number>();

export type RecoverResult = {
  /** Always true in the HTTP body — never leak whether the email has a license. */
  ok: true;
  detail:
    | "sent"
    | "rate_limited"
    | "no_license"
    | "email_failed"
    | "email_skipped";
};

/**
 * Email the license key to the address on file.
 *
 * Safety model (same as most license vendors):
 * - Key is only sent to that inbox (never returned in the API/CLI)
 * - Knowing an email alone is not enough to read the key without inbox access
 * - Generic response + cooldown limits probing / mail bombing
 *
 * Stripe: when configured, we confirm a customer exists for that email (or the
 * stored customer id). A miss does not invent a license; a hit is extra signal.
 */
export async function recoverLicenseByEmail(
  rawEmail: string,
): Promise<RecoverResult> {
  const email = normalizeEmail(rawEmail);
  if (!email || !email.includes("@")) {
    return { ok: true, detail: "no_license" };
  }

  const last = recentByEmail.get(email) ?? 0;
  if (Date.now() - last < RECOVER_COOLDOWN_MS) {
    return { ok: true, detail: "rate_limited" };
  }
  recentByEmail.set(email, Date.now());

  const license = await findLicenseByEmail(email);
  if (!license) {
    return { ok: true, detail: "no_license" };
  }

  try {
    const stripe = getStripe();
    let stripeOk = false;
    if (license.stripeCustomerId) {
      const customer = await stripe.customers.retrieve(license.stripeCustomerId);
      if (
        !("deleted" in customer && customer.deleted) &&
        normalizeEmail(customer.email || "") === email
      ) {
        stripeOk = true;
      }
    }
    if (!stripeOk) {
      const listed = await stripe.customers.list({ email, limit: 1 });
      stripeOk = listed.data.length > 0;
    }
    if (!stripeOk) {
      console.warn(
        `recover: license for ${email} has no matching Stripe customer — still emailing stored key`,
      );
    }
  } catch (err) {
    console.warn("recover: Stripe check skipped", err);
  }

  const sent = await sendLicenseKeyEmail(license, "recover");
  if (sent.sent) {
    await touchLicenseEmailed(license.key);
    return { ok: true, detail: "sent" };
  }
  if (sent.reason === "not_configured") {
    return { ok: true, detail: "email_skipped" };
  }
  console.error("recover email failed", sent);
  return { ok: true, detail: "email_failed" };
}
