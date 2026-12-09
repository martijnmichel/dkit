import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Resend } from "resend";
import {
  installCommandsForProduct,
  recoverCommand,
} from "./install-commands";
import type { LicenseRecord } from "./licenses";
import {
  isDkitStripeProduct,
  publicWwwUrl,
  STRIPE_PRODUCT_CATALOG,
} from "./stripe";

/** Stable asset host for links in the footer. */
const EMAIL_ASSET_BASE = "https://dkit.run";
const LOGO_CONTENT_ID = "dkit-logo";

const BRAND = {
  mint: "#00c769",
  mintDark: "#042a16",
  mintSoft: "#e8faf0",
  ink: "#0a0a0a",
  muted: "#52525b",
  line: "#e4e4e7",
  paper: "#ffffff",
  canvas: "#f4f4f5",
} as const;

function getResend(): Resend | null {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return null;
  return new Resend(key);
}

export function licenseFromAddress(): string {
  return (
    process.env.RESEND_FROM_EMAIL?.trim() || "dkit <team@kurbo.dev>"
  );
}

function productsLine(license: LicenseRecord): string {
  return license.products.length
    ? license.products.join(", ")
    : "your premium modules";
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function logoPngPath(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(here, "../../public/dkit-mark-email.png");
}

function readLogoPng(): Buffer | null {
  const file = logoPngPath();
  if (!fs.existsSync(file)) return null;
  return fs.readFileSync(file);
}

function licenseEmailHtml(
  license: LicenseRecord,
  kind: "purchase" | "recover",
  purchasedProduct?: string,
): string {
  const www = publicWwwUrl();
  const product =
    purchasedProduct && isDkitStripeProduct(purchasedProduct)
      ? purchasedProduct
      : license.products.find((p) => isDkitStripeProduct(p));
  const catalog =
    product && isDkitStripeProduct(product)
      ? STRIPE_PRODUCT_CATALOG[product]
      : null;
  const docsUrl = `${www}${catalog?.docsPath ?? "/docs/premium/"}`;
  const docsCta = catalog
    ? catalog.id === "recipe-restaurant"
      ? "Open recipe docs →"
      : "Open module docs →"
    : "Open docs →";
  const key = escapeHtml(license.key);
  const products = escapeHtml(productsLine(license));
  const install = escapeHtml(
    installCommandsForProduct(product, license.key),
  );

  const heading =
    kind === "purchase" ? "You're in" : "Here's your license key";
  const intro =
    kind === "purchase"
      ? `Thanks for buying ${catalog?.title ?? "dkit Pro"}. Save this key — you'll need it once to unlock installs.`
      : "Someone requested a copy of the dkit license for this email. If that wasn't you, you can ignore this message.";
  const subjectLabel =
    kind === "purchase" ? "Purchase" : "Key recovery";

  // Inline CID image (PNG) — reliable in Gmail/Apple Mail; SVG is often blocked.
  const logoImg = `<img src="cid:${LOGO_CONTENT_ID}" width="36" height="28" alt="dkit" style="display:block;border:0;outline:none;height:28px;width:auto;" />`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>dkit license</title>
</head>
<body style="margin:0;padding:0;background:${BRAND.canvas};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.canvas};padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${BRAND.paper};border-radius:12px;overflow:hidden;border:1px solid ${BRAND.line};">
          <tr>
            <td style="background:${BRAND.mintDark};padding:22px 28px;">
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="vertical-align:middle;padding-right:12px;">
                    ${logoImg}
                  </td>
                  <td style="vertical-align:middle;">
                    <div style="font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,sans-serif;font-size:18px;font-weight:700;letter-spacing:-0.03em;color:#ffffff;line-height:1;">dkit</div>
                    <div style="font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,sans-serif;font-size:11px;color:#86efac;letter-spacing:0.04em;margin-top:3px;">DIRECTUS MODULES</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="height:3px;background:${BRAND.mint};font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:28px 28px 8px;font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,sans-serif;">
              <p style="margin:0 0 6px;font-size:12px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:${BRAND.mint};">${subjectLabel}</p>
              <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:700;letter-spacing:-0.02em;color:${BRAND.ink};">${heading}</h1>
              <p style="margin:0 0 24px;font-size:15px;line-height:1.55;color:${BRAND.muted};">${intro}</p>

              <p style="margin:0 0 8px;font-size:12px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:${BRAND.muted};">License key</p>
              <div style="background:${BRAND.mintSoft};border:1px solid #b6ebd0;border-radius:8px;padding:14px 16px;margin:0 0 20px;">
                <code style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:13px;line-height:1.45;color:${BRAND.mintDark};word-break:break-all;">${key}</code>
              </div>

              <p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:${BRAND.muted};">
                Unlocked · <span style="color:${BRAND.ink};font-weight:600;">${products}</span>
              </p>

              <p style="margin:0 0 8px;font-size:12px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:${BRAND.muted};">Install</p>
              <div style="background:${BRAND.canvas};border:1px solid ${BRAND.line};border-radius:8px;padding:14px 16px;margin:0 0 24px;">
                <pre style="margin:0;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:12px;line-height:1.55;color:${BRAND.ink};white-space:pre-wrap;">${install}</pre>
              </div>

              <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 8px;">
                <tr>
                  <td style="border-radius:8px;background:${BRAND.mint};">
                    <a href="${docsUrl}" style="display:inline-block;padding:12px 18px;font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,sans-serif;font-size:14px;font-weight:600;color:${BRAND.mintDark};text-decoration:none;">
                      ${docsCta}
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px 28px;font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,sans-serif;">
              <p style="margin:0;font-size:12px;line-height:1.55;color:#a1a1aa;">
                Lost this later? Run <code style="font-size:11px;">${escapeHtml(recoverCommand())}</code>.
                Keep the key private — it unlocks premium installs for your projects.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;border-top:1px solid ${BRAND.line};font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,sans-serif;background:#fafafa;">
              <p style="margin:0;font-size:12px;line-height:1.5;color:#a1a1aa;">
                <a href="${EMAIL_ASSET_BASE}/" style="color:${BRAND.muted};text-decoration:none;font-weight:600;">dkit</a>
                · by <a href="https://kurbo.dev" style="color:${BRAND.muted};text-decoration:none;">Kurbo</a>
                · <a href="mailto:team@kurbo.dev" style="color:${BRAND.muted};text-decoration:none;">team@kurbo.dev</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export type SendLicenseEmailResult =
  | { sent: true; id?: string }
  | {
      sent: false;
      reason: "not_configured" | "invalid_email" | "provider_error";
      detail?: string;
    };

/**
 * Send license key via Resend (Kurbo). No-op with reason if RESEND_API_KEY missing.
 */
export async function sendLicenseKeyEmail(
  license: LicenseRecord,
  kind: "purchase" | "recover" = "purchase",
  opts?: { purchasedProduct?: string },
): Promise<SendLicenseEmailResult> {
  const to = license.email?.trim();
  if (!to || to.toLowerCase() === "unknown@buyer") {
    return { sent: false, reason: "invalid_email" };
  }

  const resend = getResend();
  if (!resend) {
    return { sent: false, reason: "not_configured" };
  }

  const subject =
    kind === "purchase"
      ? "Your dkit license key"
      : "Your dkit license key (recovery)";

  const logo = readLogoPng();
  // Resend uses `inlineContentId` (not contentId) so the image is CID-inlined
  // instead of a regular attachment dumped at the bottom of the message.
  const attachments = logo
    ? [
        {
          filename: "dkit-mark.png",
          content: logo,
          contentType: "image/png",
          inlineContentId: LOGO_CONTENT_ID,
        },
      ]
    : undefined;

  const { data, error } = await resend.emails.send({
    from: licenseFromAddress(),
    to: [to],
    subject,
    html: licenseEmailHtml(license, kind, opts?.purchasedProduct),
    attachments,
  });

  if (error) {
    return {
      sent: false,
      reason: "provider_error",
      detail: error.message,
    };
  }

  return { sent: true, id: data?.id };
}
