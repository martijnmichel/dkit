import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import fs from "node:fs";
import {
  findLicense,
  licenseHasProduct,
  upsertLicenseFromCheckout,
} from "./licenses.js";
import {
  findPremiumItem,
  loadPremiumIndex,
  tarballPathForItem,
} from "./premium-catalog.js";
import {
  PRODUCT_PAGE_BUILDER,
  getStripe,
  pageBuilderPriceId,
} from "./stripe.js";

const app = new Hono();

app.use(
  "*",
  cors({
    origin: (origin) => origin || "*",
    allowHeaders: ["Authorization", "Content-Type", "Stripe-Signature"],
    allowMethods: ["GET", "POST", "OPTIONS"],
  }),
);

app.get("/health", (c) => c.json({ ok: true, service: "dkit-registry-api" }));

app.get("/registry/v1/index.json", (c) => {
  const index = loadPremiumIndex();
  return c.json({
    name: index.name,
    homepage: "https://dkit.run",
    items: index.items.map((item) => ({
      id: item.id,
      type: item.type,
      title: item.title,
      description: item.description,
      version: item.version,
      remote: true,
      access: item.access,
      defaultBlocks: item.defaultBlocks,
      registryDependencies: item.registryDependencies,
      slot: item.slot,
      route: item.route,
      frameworks: item.frameworks,
      uiKits: item.uiKits,
    })),
  });
});

app.get("/registry/v1/products", (c) => {
  return c.json({
    products: [
      {
        id: PRODUCT_PAGE_BUILDER,
        title: "Dynamic Page Builder",
        priceUsd: 99,
        description:
          "Composable Directus pages with M2A blocks and the page-renderer UI.",
        includes: ["page-builder", "page-renderer"],
      },
    ],
  });
});

app.post("/registry/v1/checkout", async (c) => {
  try {
    const body = (await c.req.json().catch(() => ({}))) as {
      email?: string;
      product?: string;
    };
    const product = body.product ?? PRODUCT_PAGE_BUILDER;
    if (product !== PRODUCT_PAGE_BUILDER) {
      return c.json({ error: `Unknown product "${product}"` }, 400);
    }

    const stripe = getStripe();
    const www = (process.env.PUBLIC_WWW_URL || "https://dkit.run").replace(
      /\/$/,
      "",
    );
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: body.email || undefined,
      line_items: [{ price: pageBuilderPriceId(), quantity: 1 }],
      success_url: `${www}/docs/modules/page-builder/?licensed=1&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${www}/docs/modules/page-builder/?canceled=1`,
      metadata: {
        dkit_product: PRODUCT_PAGE_BUILDER,
      },
    });

    return c.json({ url: session.url, sessionId: session.id });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return c.json({ error: message }, 500);
  }
});

app.post("/registry/v1/webhook", async (c) => {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return c.json({ error: "STRIPE_WEBHOOK_SECRET is not set" }, 500);
  }

  const signature = c.req.header("stripe-signature");
  if (!signature) {
    return c.json({ error: "Missing stripe-signature" }, 400);
  }

  const raw = await c.req.text();
  let event;
  try {
    event = stripe.webhooks.constructEvent(raw, signature, secret);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return c.json({ error: `Webhook signature: ${message}` }, 400);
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

    if (session.payment_status === "paid" || session.payment_status === "no_payment_required") {
      const product =
        session.metadata?.dkit_product || PRODUCT_PAGE_BUILDER;
      const email =
        session.customer_details?.email ||
        session.customer_email ||
        "unknown@buyer";
      const license = upsertLicenseFromCheckout({
        email,
        products: [product],
        stripeSessionId: session.id,
        stripeCustomerId:
          typeof session.customer === "string" ? session.customer : null,
      });
      console.log(
        `Issued license for ${email} products=[${license.products.join(",")}] key=${license.key.slice(0, 12)}…`,
      );
    }
  }

  return c.json({ received: true });
});

/** Exchange a completed Checkout session for the issued license key (success page). */
app.get("/registry/v1/checkout/:sessionId/license", async (c) => {
  try {
    const sessionId = c.req.param("sessionId");
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.payment_status !== "paid") {
      return c.json({ error: "Payment not completed" }, 402);
    }

    const email =
      session.customer_details?.email ||
      session.customer_email ||
      "unknown@buyer";
    const product =
      session.metadata?.dkit_product || PRODUCT_PAGE_BUILDER;
    const license = upsertLicenseFromCheckout({
      email,
      products: [product],
      stripeSessionId: session.id,
      stripeCustomerId:
        typeof session.customer === "string" ? session.customer : null,
    });

    return c.json({
      licenseKey: license.key,
      email: license.email,
      products: license.products,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return c.json({ error: message }, 500);
  }
});

app.get("/registry/v1/me", (c) => {
  const auth = c.req.header("authorization") || "";
  const key = auth.replace(/^Bearer\s+/i, "").trim();
  const license = findLicense(key);
  if (!license) {
    return c.json({ error: "Invalid license key" }, 401);
  }
  return c.json({
    email: license.email,
    products: license.products,
    createdAt: license.createdAt,
  });
});

app.get("/registry/v1/items/:id", async (c) => {
  const auth = c.req.header("authorization") || "";
  const key = auth.replace(/^Bearer\s+/i, "").trim();
  const license = findLicense(key);
  if (!license) {
    return c.json(
      {
        error: "Invalid license key",
        buyUrl: "https://dkit.run/docs/modules/page-builder/",
      },
      401,
    );
  }

  const id = c.req.param("id");
  const item = findPremiumItem(id);
  if (!item) {
    return c.json({ error: `Unknown premium item "${id}"` }, 404);
  }

  const product = item.access?.product;
  if (!product || !licenseHasProduct(license, product)) {
    return c.json(
      {
        error: `License does not include product "${product ?? "unknown"}"`,
        buyUrl: "https://dkit.run/docs/modules/page-builder/",
        requiredProduct: product,
      },
      403,
    );
  }

  const tar = tarballPathForItem(item);
  if (!fs.existsSync(tar)) {
    return c.json(
      { error: `Tarball missing for ${id}. Run pnpm premium:pack` },
      500,
    );
  }

  const bytes = fs.readFileSync(tar);
  return new Response(bytes, {
    status: 200,
    headers: {
      "Content-Type": "application/gzip",
      "Content-Disposition": `attachment; filename="${id}@${item.version}.tar.gz"`,
      "X-Dkit-Item-Id": id,
      "X-Dkit-Item-Version": item.version,
      "X-Dkit-Item-Type": String(item.type),
    },
  });
});

const port = Number(process.env.PORT || 8787);
console.log(`dkit registry-api listening on http://localhost:${port}`);
console.log(
  `Local Stripe webhook: stripe listen --forward-to localhost:${port}/registry/v1/webhook`,
);

serve({ fetch: app.fetch, port });
