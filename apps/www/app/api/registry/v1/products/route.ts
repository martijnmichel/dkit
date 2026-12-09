import { NextResponse } from "next/server";
import { STRIPE_PRODUCT_CATALOG } from "@/lib/registry/stripe";

export const runtime = "nodejs";

export function GET() {
  return NextResponse.json({
    products: Object.values(STRIPE_PRODUCT_CATALOG).map((p) => ({
      id: p.id,
      title: p.title,
      priceUsd: p.priceUsd,
      description: p.description,
      includes: p.includes,
      docsPath: p.docsPath,
    })),
  });
}
