import fs from "node:fs";
import path from "node:path";
import type { DkitProjectConfig } from "@dkit/shared";
import { getBundledRegistryRoot } from "./paths.js";
import { resolveAliasPath } from "./paths.js";

/** Install shared query helpers as lib/dkit/helpers.ts. */
export function writeQueryHelpers(
  projectRoot: string,
  config: DkitProjectConfig,
): string {
  const libDir = resolveAliasPath(config.aliases.lib, projectRoot);
  fs.mkdirSync(libDir, { recursive: true });
  const dest = path.join(libDir, "helpers.ts");
  const src = path.join(getBundledRegistryRoot(), "shared", "helpers.ts");
  if (!fs.existsSync(src)) {
    throw new Error(`Shared query helpers missing at ${src}`);
  }
  fs.copyFileSync(src, dest);
  return dest;
}
