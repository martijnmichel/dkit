import fs from "node:fs";
import { NextResponse } from "next/server";
import { bearerLicense } from "@/lib/registry/auth";
import { licenseHasProduct } from "@/lib/registry/licenses";
import {
  findPremiumItem,
  tarballPathForItem,
} from "@/lib/registry/premium-catalog";
import {
  isDkitStripeProduct,
  publicWwwUrl,
  STRIPE_PRODUCT_CATALOG,
} from "@/lib/registry/stripe";

export const runtime = "nodejs";

function buyUrlForProduct(product?: string): string {
  const www = publicWwwUrl();
  if (product && isDkitStripeProduct(product)) {
    return `${www}${STRIPE_PRODUCT_CATALOG[product].docsPath}`;
  }
  return `${www}/docs/modules/page-builder/`;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const item = findPremiumItem(id);
  const product = item?.access?.product;
  const buyUrl = buyUrlForProduct(product);

  const license = await bearerLicense(request);
  if (!license) {
    return NextResponse.json(
      {
        error: "Invalid license key",
        buyUrl,
      },
      { status: 401 },
    );
  }

  if (!item) {
    return NextResponse.json(
      { error: `Unknown premium item "${id}"` },
      { status: 404 },
    );
  }

  if (!product || !licenseHasProduct(license, product)) {
    return NextResponse.json(
      {
        error: `License does not include product "${product ?? "unknown"}"`,
        buyUrl,
        requiredProduct: product,
      },
      { status: 403 },
    );
  }

  const tar = tarballPathForItem(item);
  if (!fs.existsSync(tar)) {
    return NextResponse.json(
      { error: `Tarball missing for ${id}. Run pnpm premium:pack` },
      { status: 500 },
    );
  }

  const bytes = fs.readFileSync(tar);
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": "application/gzip",
      "Content-Disposition": `attachment; filename="${id}@${item.version}.tar.gz"`,
      "X-Dkit-Item-Id": id,
      "X-Dkit-Item-Version": item.version,
      "X-Dkit-Item-Type": String(item.type),
    },
  });
}
