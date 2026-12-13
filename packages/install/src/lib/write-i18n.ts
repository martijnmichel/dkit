import fs from "node:fs";
import path from "node:path";
import type { DkitProjectConfig } from "@dkit/shared";
import { getBundledRegistryRoot } from "./paths.js";
import { resolveAliasPath } from "./paths.js";

/** Install shared content-locale helpers as lib/dkit/i18n.ts. */
export function writeI18nHelpers(
  projectRoot: string,
  config: DkitProjectConfig,
): string {
  const libDir = resolveAliasPath(config.aliases.lib, projectRoot);
  fs.mkdirSync(libDir, { recursive: true });
  const dest = path.join(libDir, "i18n.ts");
  const src = path.join(getBundledRegistryRoot(), "shared", "i18n.ts");
  if (!fs.existsSync(src)) {
    throw new Error(`Shared i18n helpers missing at ${src}`);
  }
  fs.copyFileSync(src, dest);
  return dest;
}
