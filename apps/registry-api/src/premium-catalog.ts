import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { premiumDist, premiumRoot } from "./paths.js";

export type PremiumItem = {
  id: string;
  type: string;
  title: string;
  description: string;
  version: string;
  path?: string;
  access?: {
    tier: string;
    product?: string;
    priceUsd?: number;
  };
  [key: string]: unknown;
};

export function ensurePremiumPacked(): void {
  const indexPath = path.join(premiumDist(), "registry.premium.json");
  if (fs.existsSync(indexPath)) return;
  const pack = path.join(premiumRoot(), "scripts/pack.mjs");
  if (!fs.existsSync(pack)) {
    throw new Error(
      `Premium registry not found at ${premiumRoot()}. Init the submodule.`,
    );
  }
  execFileSync(process.execPath, [pack], {
    cwd: premiumRoot(),
    stdio: "inherit",
  });
}

export function loadPremiumIndex(): {
  name: string;
  items: PremiumItem[];
} {
  ensurePremiumPacked();
  const file = path.join(premiumDist(), "registry.premium.json");
  return JSON.parse(fs.readFileSync(file, "utf8")) as {
    name: string;
    items: PremiumItem[];
  };
}

export function findPremiumItem(id: string): PremiumItem | null {
  return loadPremiumIndex().items.find((i) => i.id === id) ?? null;
}

export function tarballPathForItem(item: PremiumItem): string {
  ensurePremiumPacked();
  return path.join(premiumDist(), `${item.id}@${item.version}.tar.gz`);
}
