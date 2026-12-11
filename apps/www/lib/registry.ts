import fs from "node:fs";
import path from "node:path";
import {
  DIRECTUS_COLLECTION_FALLBACK_ICON,
  DIRECTUS_FOLDER_ICON,
} from "@/lib/directus-icons";
import type { RestSchemaDoc } from "@/lib/schema-docs";

export type ItemAccess = {
  tier?: "free" | "premium";
  product?: string;
  priceUsd?: number;
};

export type RegistryItem = {
  id: string;
  type: "dkit:module" | "dkit:block" | "dkit:recipe";
  title: string;
  description: string;
  version: string;
  path?: string;
  remote?: boolean;
  access?: ItemAccess;
  /** Docs sidebar group */
  category?: string;
  defaultBlocks?: string[];
  registryDependencies?: string[];
  modules?: string[];
  slot?: string;
  route?: { kind: "index" | "slug" | "static" };
};

export type RegistryIndex = {
  name: string;
  homepage?: string;
  version?: string;
  items: RegistryItem[];
};

/** Prefer packages/registry in monorepo; fall back to synced public/r. */
export function registryRoot(): string {
  const candidates = [
    path.join(process.cwd(), "../../packages/registry"),
    path.join(process.cwd(), "public/r"),
  ];
  for (const c of candidates) {
    if (fs.existsSync(path.join(c, "registry.json"))) return c;
  }
  return candidates[0]!;
}

export function premiumRegistryRoot(): string | null {
  const candidates = [
    path.join(process.cwd(), "../../packages/registry-premium"),
    path.join(process.cwd(), "packages/registry-premium"),
  ];
  for (const c of candidates) {
    if (fs.existsSync(path.join(c, "registry.premium.json"))) return c;
  }
  return null;
}

/** Resolve `modules/<id>` or `blocks/<id>` from free or premium registry trees. */
export function itemSourceRoot(
  kind: "modules" | "blocks",
  id: string,
): string | null {
  const free = path.join(registryRoot(), kind, id);
  if (fs.existsSync(path.join(free, "module.json"))) return free;
  const prem = premiumRegistryRoot();
  if (!prem) return null;
  const paid = path.join(prem, kind, id);
  if (fs.existsSync(path.join(paid, "module.json"))) return paid;
  return null;
}

export function isPremiumItem(item: RegistryItem | undefined | null): boolean {
  return item?.access?.tier === "premium" || item?.remote === true;
}

/**
 * Blocks owned by a module — first `registryDependencies` entry is the owner
 * (same convention as CLI `blockModuleId`). Soft peers / cross-deps (e.g. cart
 * → products) must not surface on the dependency’s docs page.
 */
export function getBlocksForModule(moduleId: string): RegistryItem[] {
  return getRegistry().items.filter(
    (i) =>
      i.type === "dkit:block" &&
      (i.registryDependencies?.[0] ?? undefined) === moduleId,
  );
}

export function getRegistry(): RegistryIndex {
  const root = registryRoot();
  return JSON.parse(
    fs.readFileSync(path.join(root, "registry.json"), "utf8"),
  ) as RegistryIndex;
}

function resolveItemDir(item: RegistryItem): string | null {
  if (item.path) {
    const free = path.join(registryRoot(), item.path);
    if (fs.existsSync(path.join(free, "module.json"))) return free;
  }

  const prem = premiumRegistryRoot();
  if (!prem) return null;

  const premiumIndex = JSON.parse(
    fs.readFileSync(path.join(prem, "registry.premium.json"), "utf8"),
  ) as RegistryIndex;
  const premiumItem = premiumIndex.items.find((i) => i.id === item.id);
  if (premiumItem?.path) {
    const dir = path.join(prem, premiumItem.path);
    if (fs.existsSync(path.join(dir, "module.json"))) return dir;
  }

  for (const kind of ["modules", "blocks"] as const) {
    const dir = path.join(prem, kind, item.id);
    if (fs.existsSync(path.join(dir, "module.json"))) return dir;
  }
  return null;
}

export function getModuleMeta(id: string) {
  const index = getRegistry();
  const item = index.items.find((i) => i.id === id);
  if (!item) return null;

  const dir = resolveItemDir(item);
  if (!dir) {
    return {
      item,
      manifest: {
        id: item.id,
        title: item.title,
        description: item.description,
        version: item.version,
        access: item.access,
      } as Record<string, unknown>,
      schema: undefined,
      access: undefined,
      flows: undefined,
      seed: undefined,
      sourceMissing: true as const,
    };
  }

  const manifest = JSON.parse(
    fs.readFileSync(path.join(dir, "module.json"), "utf8"),
  ) as Record<string, unknown>;

  let schema: unknown;
  let access: unknown;
  let flows: unknown;
  let seed: unknown;
  const schemaPath = path.join(dir, "schema/snapshot.json");
  const accessPath = path.join(dir, "access/policies.json");
  const flowsPath = path.join(dir, "services/flows.json");
  const seedPath = path.join(dir, "services/seed.json");
  if (fs.existsSync(schemaPath))
    schema = JSON.parse(fs.readFileSync(schemaPath, "utf8"));
  if (fs.existsSync(accessPath))
    access = JSON.parse(fs.readFileSync(accessPath, "utf8"));
  if (fs.existsSync(flowsPath))
    flows = JSON.parse(fs.readFileSync(flowsPath, "utf8"));
  if (fs.existsSync(seedPath))
    seed = JSON.parse(fs.readFileSync(seedPath, "utf8"));

  return {
    item,
    manifest,
    schema,
    access,
    flows,
    seed,
    sourceMissing: false as const,
  };
}

/**
 * Material Symbol for a module from its schema snapshot.
 * Skip the shared `site` folder (`web`) so Site-grouped modules don’t all
 * look identical in the docs nav — prefer the module folder or first collection.
 */
export function getModuleIcon(moduleId: string): string {
  const meta = getModuleMeta(moduleId);
  const collections =
    (meta?.schema as RestSchemaDoc | undefined)?.collections ?? [];

  const ownFolder = collections.find(
    (c) => c.schema === null && c.collection !== "site" && c.meta?.icon,
  );
  if (ownFolder?.meta?.icon) return ownFolder.meta.icon;

  const dataCollection = collections.find(
    (c) => c.schema != null && c.meta?.icon,
  );
  if (dataCollection?.meta?.icon) return dataCollection.meta.icon;

  const anyFolder = collections.find(
    (c) => c.schema === null && c.meta?.icon,
  );
  if (anyFolder?.meta?.icon) return anyFolder.meta.icon;

  if (collections.some((c) => c.schema === null)) return DIRECTUS_FOLDER_ICON;
  return DIRECTUS_COLLECTION_FALLBACK_ICON;
}
