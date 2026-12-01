import { NextResponse } from "next/server";
import { PRODUCT_PAGE_BUILDER } from "@/lib/registry/stripe";

export const runtime = "nodejs";

export function GET() {
  return NextResponse.json({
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
}
