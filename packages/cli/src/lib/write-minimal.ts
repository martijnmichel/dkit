import fs from "node:fs";
import path from "node:path";
import { getBundledRegistryRoot } from "./paths.js";

/** App-relative path for shared minimal UI CSS */
export const DKIT_MINIMAL_REL = path.join("styles", "dkit", "minimal.css");

/**
 * Install shared minimal-kit primitives (idempotent overwrite of generated file).
 * Cards / labels / headlines depend on this class contract.
 */
export function writeSharedMinimal(
  projectRoot: string,
  overwrite = true,
): { written?: string; skipped?: string } {
  const dest = path.join(projectRoot, DKIT_MINIMAL_REL);
  if (fs.existsSync(dest) && !overwrite) {
    return { skipped: dest };
  }

  const src = path.join(getBundledRegistryRoot(), "shared", "minimal.css");
  if (!fs.existsSync(src)) {
    throw new Error(`Shared minimal stylesheet missing at ${src}`);
  }

  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  return { written: dest };
}
