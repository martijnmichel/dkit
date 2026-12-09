import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { premiumDist, premiumRoot } from "./paths";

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

function sourceIndexPath(): string {
  return path.join(premiumRoot(), "registry.premium.json");
}

function distIndexPath(): string {
  return path.join(premiumDist(), "registry.premium.json");
}

function runPack(): void {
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

/** True when dist is missing items/tarballs present in the source index. */
function distNeedsRepack(): boolean {
  const srcPath = sourceIndexPath();
  const distPath = distIndexPath();
  if (!fs.existsSync(srcPath)) return false;
  if (!fs.existsSync(distPath)) return true;

  const src = JSON.parse(fs.readFileSync(srcPath, "utf8")) as {
    items: PremiumItem[];
  };
  const dist = JSON.parse(fs.readFileSync(distPath, "utf8")) as {
    items: PremiumItem[];
  };
  const distIds = new Set(dist.items.map((i) => i.id));
  for (const item of src.items) {
    if (!item.path) continue;
    if (!distIds.has(item.id)) return true;
    const tar = path.join(
      premiumDist(),
      `${item.id}@${item.version}.tar.gz`,
    );
    if (!fs.existsSync(tar)) return true;
  }
  return false;
}

export function ensurePremiumPacked(): void {
  if (distNeedsRepack()) {
    runPack();
  }
}

export function loadPremiumIndex(): {
  name: string;
  items: PremiumItem[];
} {
  ensurePremiumPacked();
  const file = distIndexPath();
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
  const tar = path.join(premiumDist(), `${item.id}@${item.version}.tar.gz`);
  if (!fs.existsSync(tar)) {
    runPack();
  }
  return tar;
}
