import fs from "node:fs";
import path from "node:path";
import type { DkitProjectConfig } from "@dkit/shared";
import { getBundledRegistryRoot } from "./paths.js";
import { resolveAliasPath } from "./paths.js";

/** Install module URL helpers as lib/dkit/paths.ts. */
export function writePathHelpers(
  projectRoot: string,
  config: DkitProjectConfig,
): string {
  const libDir = resolveAliasPath(config.aliases.lib, projectRoot);
  fs.mkdirSync(libDir, { recursive: true });
  const dest = path.join(libDir, "paths.ts");
  const src = path.join(getBundledRegistryRoot(), "shared", "paths.ts");
  if (!fs.existsSync(src)) {
    throw new Error(`Shared path helpers missing at ${src}`);
  }
  fs.copyFileSync(src, dest);
  return dest;
}
