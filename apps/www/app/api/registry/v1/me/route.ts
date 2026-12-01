import { NextResponse } from "next/server";
import { bearerLicense } from "@/lib/registry/auth";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const license = await bearerLicense(request);
  if (!license) {
    return NextResponse.json({ error: "Invalid license key" }, { status: 401 });
  }
  return NextResponse.json({
    email: license.email,
    products: license.products,
    createdAt: license.createdAt,
  });
}
