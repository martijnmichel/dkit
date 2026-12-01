import fs from "node:fs";
import { NextResponse } from "next/server";
import { bearerLicense } from "@/lib/registry/auth";
import { licenseHasProduct } from "@/lib/registry/licenses";
import {
  findPremiumItem,
  tarballPathForItem,
} from "@/lib/registry/premium-catalog";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const license = await bearerLicense(request);
  if (!license) {
    return NextResponse.json(
      {
        error: "Invalid license key",
        buyUrl: "https://dkit.run/docs/modules/page-builder/",
      },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  const item = findPremiumItem(id);
  if (!item) {
    return NextResponse.json(
      { error: `Unknown premium item "${id}"` },
      { status: 404 },
    );
  }

  const product = item.access?.product;
  if (!product || !licenseHasProduct(license, product)) {
    return NextResponse.json(
      {
        error: `License does not include product "${product ?? "unknown"}"`,
        buyUrl: "https://dkit.run/docs/modules/page-builder/",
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
