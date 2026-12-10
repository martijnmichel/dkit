import fs from "node:fs";
import path from "node:path";
import {
  RecipeManifestSchema,
  type RecipeManifest,
  type RegistryIndex,
  type DkitProjectConfig,
  isPremiumAccess,
} from "@dkit/shared";
import {
  allowLocalPremium,
  localPremiumItemDir,
  needsPremiumFetch,
  resolvePremiumItemDir,
} from "./premium-fetch.js";
import { loadRegistryIndex } from "./registry.js";
import {
  resolveDefaultBlocksFromTemplates,
  type TemplateOverrides,
} from "./templates.js";

export type LoadedRecipe = {
  manifest: RecipeManifest;
  dir: string;
  /**
   * Optional per-module seed overlays from `recipes/<id>/seed/<moduleId>.json`.
   * When present, replaces that module’s default `services/seed.json` on install.
   */
  seedOverlays: Record<string, string>;
  /** @deprecated use seedOverlays.navigation */
  navigationSeedPath: string | null;
};

/** Map `seed/<moduleId>.json` → absolute path (skips non-.json). */
export function loadRecipeSeedOverlays(recipeDir: string): Record<string, string> {
  const seedDir = path.join(recipeDir, "seed");
  const out: Record<string, string> = {};
  if (!fs.existsSync(seedDir)) return out;
  for (const name of fs.readdirSync(seedDir)) {
    if (!name.endsWith(".json")) continue;
    const moduleId = name.slice(0, -".json".length);
    if (!moduleId) continue;
    out[moduleId] = path.join(seedDir, name);
  }
  return out;
}

export async function loadRecipe(
  id: string,
  registryUrlOrPath: string | undefined,
  projectConfig?: DkitProjectConfig | null,
): Promise<LoadedRecipe> {
  const { index, root } = await loadRegistryIndex(registryUrlOrPath);
  // Recipe ids can match module ids (e.g. blog) — always filter by type.
  const entry = index.items.find(
    (i) => i.id === id && i.type === "dkit:recipe",
  );
  if (!entry) {
    const recipes = index.items
      .filter((i) => i.type === "dkit:recipe")
      .map((i) => i.id);
    throw new Error(
      `Unknown recipe "${id}". Available: ${recipes.join(", ") || "(none)"}`,
    );
  }

  let dir: string;
  if (needsPremiumFetch(entry)) {
    dir = await resolvePremiumItemDir(entry, projectConfig);
  } else if (!entry.path) {
    throw new Error(`Recipe "${id}" has no path`);
  } else {
    dir = path.join(root, entry.path);
  }

  const manifestPath = path.join(dir, "recipe.json");
  if (!fs.existsSync(manifestPath)) {
    // Premium local: recipe.json may live at recipes/<id>/recipe.json
    const alt = allowLocalPremium() ? localPremiumItemDir(id) : null;
    if (alt && fs.existsSync(path.join(alt, "recipe.json"))) {
      dir = alt;
    } else {
      throw new Error(`recipe.json missing for "${id}" at ${dir}`);
    }
  }

  const manifest = RecipeManifestSchema.parse(
    JSON.parse(fs.readFileSync(path.join(dir, "recipe.json"), "utf8")),
  );

  const seedOverlays = loadRecipeSeedOverlays(dir);
  return {
    manifest,
    dir,
    seedOverlays,
    navigationSeedPath: seedOverlays.navigation ?? null,
  };
}

export function listRecipes(index: RegistryIndex) {
  return index.items.filter((i) => i.type === "dkit:recipe");
}

export function recipeSupportsMultilocale(recipe: RecipeManifest): boolean {
  return Boolean(recipe.multilocale?.supported);
}

export function isPremiumRecipe(recipe: RecipeManifest): boolean {
  return isPremiumAccess(recipe.access);
}

/** Expand recipe modules into install plan pieces. */
export function expandRecipePlan(
  recipe: RecipeManifest,
  index: RegistryIndex,
  registryRoot: string,
): {
  modules: string[];
  blocks: string[];
  moduleBasePaths: Record<string, string>;
  moduleBlocks: Record<string, string[]>;
  templateOverridesByModule: Record<string, TemplateOverrides>;
} {
  const modules: string[] = [];
  const blocks: string[] = [];
  const moduleBasePaths: Record<string, string> = {};
  const moduleBlocks: Record<string, string[]> = {};
  const templateOverridesByModule: Record<string, TemplateOverrides> = {};

  for (const spec of recipe.modules) {
    modules.push(spec.id);
    const overrides = (spec.template ?? {}) as TemplateOverrides;
    templateOverridesByModule[spec.id] = overrides;

    const resolved = resolveDefaultBlocksFromTemplates(
      spec.id,
      index,
      registryRoot,
      overrides,
      spec.blocks,
    );
    moduleBlocks[spec.id] = resolved;
    for (const b of resolved) {
      if (!blocks.includes(b)) blocks.push(b);
    }

    if (spec.basePath) {
      moduleBasePaths[spec.id] = spec.basePath;
    } else {
      const entry = index.items.find((i) => i.id === spec.id);
      // defaultBasePath is on module.json; index may not have it — leave empty for caller
      if (entry?.type === "dkit:module") {
        // path resolved later from loaded manifest
      }
    }
  }

  return {
    modules,
    blocks,
    moduleBasePaths,
    moduleBlocks,
    templateOverridesByModule,
  };
}
