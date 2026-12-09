import fs from "node:fs";
import path from "node:path";
import type { DkitProjectConfig, UiAdapter } from "@dkit/shared";
import { getBundledRegistryRoot, resolveAliasPath } from "./paths.js";

export type SharedUiCatalogItem = {
  id: string;
  title?: string;
  frameworks?: string[];
  uiKits?: string[];
  dest: string;
  when?: string[];
};

type SharedUiCatalog = {
  items: SharedUiCatalogItem[];
};

function sharedUiRoot(): string {
  return path.join(getBundledRegistryRoot(), "shared", "ui");
}

export function loadSharedUiCatalog(): SharedUiCatalogItem[] {
  const indexPath = path.join(sharedUiRoot(), "index.json");
  if (!fs.existsSync(indexPath)) return [];
  const raw = JSON.parse(fs.readFileSync(indexPath, "utf8")) as SharedUiCatalog;
  return Array.isArray(raw.items) ? raw.items : [];
}

export function getSharedUiItem(id: string): SharedUiCatalogItem | undefined {
  return loadSharedUiCatalog().find((item) => item.id === id);
}

function pickUiKit(
  item: SharedUiCatalogItem,
  preferred: UiAdapter,
): UiAdapter {
  const kits = (item.uiKits ?? ["shadcn"]) as UiAdapter[];
  if (kits.includes(preferred)) return preferred;
  const first = kits[0];
  if (first === "shadcn" || first === "minimal") return first;
  return "shadcn";
}

function resolveSharedUiSource(
  item: SharedUiCatalogItem,
  framework: string,
  uiKit: UiAdapter,
): string {
  const base = path.join(sharedUiRoot(), item.id, "ui", uiKit, framework);
  const candidates = [
    path.join(base, item.dest),
    path.join(base, `${item.id}.tsx`),
    path.join(base, `${item.id}.ts`),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error(
    `Shared UI "${item.id}" missing for ${uiKit}/${framework} under ${base}`,
  );
}

/**
 * Copy a shared global UI component into `aliases.components` (e.g. locale-switcher).
 * Not a module — used when multilocales (or other catalog `when` hints) apply.
 */
export function writeSharedUi(
  projectRoot: string,
  id: string,
  config: Pick<DkitProjectConfig, "framework" | "uiAdapter" | "aliases">,
): string {
  const item = getSharedUiItem(id);
  if (!item) {
    throw new Error(`Unknown shared UI id: ${id}`);
  }

  const framework = config.framework ?? "next";
  if (item.frameworks?.length && !item.frameworks.includes(framework)) {
    throw new Error(
      `Shared UI "${id}" does not support framework "${framework}"`,
    );
  }

  const uiKit = pickUiKit(item, config.uiAdapter ?? "shadcn");
  const src = resolveSharedUiSource(item, framework, uiKit);
  const componentsDir = resolveAliasPath(config.aliases.components, projectRoot);
  fs.mkdirSync(componentsDir, { recursive: true });
  const dest = path.join(componentsDir, item.dest);
  fs.copyFileSync(src, dest);
  return dest;
}

/**
 * Strip LocaleSwitcher from a recipe SiteShell (non-multilocale creates).
 * Recipes compose `<LocaleSwitcher />` in source; create removes it when
 * multilocales is off so the missing shared file is not imported.
 */
export function stripLocaleSwitcherFromSiteShell(source: string): string {
  if (
    !source.includes("LocaleSwitcher") &&
    !source.includes("locale-switcher")
  ) {
    return source;
  }

  let out = source.replace(
    /^\s*import\s*\{[^}]*LocaleSwitcher[^}]*\}\s*from\s*["']@\/components\/dkit\/locale-switcher["'];?\s*\n/m,
    "",
  );
  out = out.replace(/\n?\s*<LocaleSwitcher\s*\/>/g, "");
  // Collapse gap-3 that only existed for the switcher cluster if left empty-looking —
  // keep gap-3; harmless without the switcher.
  return out;
}
