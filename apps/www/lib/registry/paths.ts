import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
/** apps/www */
export const wwwRoot = path.resolve(here, "../..");
export const monorepoRoot = path.resolve(wwwRoot, "../..");

export function premiumRoot(): string {
  if (process.env.PREMIUM_ROOT) {
    return path.resolve(process.env.PREMIUM_ROOT);
  }
  return path.join(monorepoRoot, "packages/registry-premium");
}

export function premiumDist(): string {
  if (process.env.PREMIUM_DIST) {
    return path.resolve(process.env.PREMIUM_DIST);
  }
  return path.join(premiumRoot(), "dist");
}

export function licenseStorePath(): string {
  if (process.env.LICENSE_STORE) {
    return path.resolve(process.env.LICENSE_STORE);
  }
  return path.join(wwwRoot, "data/licenses.json");
}
