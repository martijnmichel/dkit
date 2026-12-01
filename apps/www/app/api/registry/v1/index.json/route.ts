import { NextResponse } from "next/server";
import { loadPremiumIndex } from "@/lib/registry/premium-catalog";

export const runtime = "nodejs";

export function GET() {
  const index = loadPremiumIndex();
  return NextResponse.json({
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
}
