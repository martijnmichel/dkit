import fs from "node:fs";
import path from "node:path";
import type { DkitProjectConfig } from "@dkit/shared";
import { getBundledRegistryRoot, resolveAliasPath } from "./paths.js";

/** Install shared InfiniteList as components/dkit/infinite-list.tsx. */
export function writeInfiniteList(
  projectRoot: string,
  config: DkitProjectConfig,
): string {
  const componentsDir = resolveAliasPath(config.aliases.components, projectRoot);
  fs.mkdirSync(componentsDir, { recursive: true });
  const dest = path.join(componentsDir, "infinite-list.tsx");
  const src = path.join(
    getBundledRegistryRoot(),
    "shared",
    "infinite-list.tsx",
  );
  if (!fs.existsSync(src)) {
    throw new Error(`Shared InfiniteList missing at ${src}`);
  }
  fs.copyFileSync(src, dest);
  return dest;
}

export function blockNeedsInfiniteList(blockId: string): boolean {
  return blockId.includes("infinite-list");
}
