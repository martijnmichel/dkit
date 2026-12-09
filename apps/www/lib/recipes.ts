import fs from "node:fs";
import path from "node:path";
import {
  getRegistry,
  premiumRegistryRoot,
  registryRoot,
  type ItemAccess,
  type RegistryItem,
} from "@/lib/registry";

export type DemoRecipeMeta = {
  id: string;
  title: string;
  tier: "free" | "premium";
  nextPort: number;
  cmsPort: number;
  host: string;
  cmsHost: string;
};

/** Directus 12 Core tier user-collection cap (translations + junctions count). */
export const DIRECTUS_CORE_COLLECTIONS_LIMIT = 25;

export const DIRECTUS_OIG_URL = "https://directus.com/oig";

export type RecipeDoc = {
  id: string;
  title: string;
  description: string;
  version: string;
  access?: ItemAccess;
  modules: string[];
  demo: DemoRecipeMeta | null;
  /** Live demo origin (prod host or local port). */
  demoUrl: string;
  cmsUrl: string;
  /** Estimated Directus user tables without multilocales. */
  collectionsMono: number;
  /** Estimated Directus user tables with multilocales (+ languages). */
  collectionsMultilocale: number;
  /**
   * Directus 12 Core collection headroom.
   * - `required` — even without multilocales
   * - `multilocale` — only the translations install exceeds Core
   */
  directusLicense: "required" | "multilocale" | null;
};
type RecipesFile = {
  domainSuffix: string;
  recipes: DemoRecipeMeta[];
};

function recipesFilePath(): string {
  const candidates = [
    path.join(process.cwd(), "../../docker/demo/recipes.json"),
    path.join(process.cwd(), "docker/demo/recipes.json"),
    path.join(process.cwd(), "../docker/demo/recipes.json"),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0]!;
}

export function loadDemoRecipes(): DemoRecipeMeta[] {
  const file = recipesFilePath();
  if (!fs.existsSync(file)) return [];
  const data = JSON.parse(fs.readFileSync(file, "utf8")) as RecipesFile;
  return data.recipes ?? [];
}

function recipeManifest(
  id: string,
): { title: string; description: string; version: string; access?: ItemAccess; modules: string[] } | null {
  const index = getRegistry();
  const item = index.items.find(
    (i) => i.id === id && (i as { type?: string }).type === "dkit:recipe",
  ) as (RegistryItem & { type: string; modules?: string[] }) | undefined;

  const freeDir = path.join(registryRoot(), "recipes", id);
  const premRoot = premiumRegistryRoot();
  const premDir = premRoot ? path.join(premRoot, "recipes", id) : null;
  const dir =
    fs.existsSync(path.join(freeDir, "recipe.json"))
      ? freeDir
      : premDir && fs.existsSync(path.join(premDir, "recipe.json"))
        ? premDir
        : null;

  if (dir) {
    const manifest = JSON.parse(
      fs.readFileSync(path.join(dir, "recipe.json"), "utf8"),
    ) as {
      title?: string;
      description?: string;
      version?: string;
      access?: ItemAccess;
      modules?: Array<string | { id: string }>;
    };
    return {
      title: manifest.title ?? item?.title ?? id,
      description: manifest.description ?? item?.description ?? "",
      version: manifest.version ?? item?.version ?? "0.1.0",
      access: manifest.access ?? item?.access,
      modules: (manifest.modules ?? []).map((m) =>
        typeof m === "string" ? m : m.id,
      ),
    };
  }

  if (!item) return null;
  return {
    title: item.title,
    description: item.description,
    version: item.version,
    access: item.access,
    modules: item.modules ?? [],
  };
}

function moduleSchemaDir(moduleId: string): string | null {
  const free = path.join(registryRoot(), "modules", moduleId, "schema");
  if (fs.existsSync(free)) return free;
  const premRoot = premiumRegistryRoot();
  if (!premRoot) return null;
  const prem = path.join(premRoot, "modules", moduleId, "schema");
  return fs.existsSync(prem) ? prem : null;
}

function countSchemaTables(snapshotPath: string): number {
  if (!fs.existsSync(snapshotPath)) return 0;
  try {
    const snap = JSON.parse(fs.readFileSync(snapshotPath, "utf8")) as {
      collections?: Array<{ schema?: unknown }>;
    };
    return (snap.collections ?? []).filter((c) => c.schema != null).length;
  } catch {
    return 0;
  }
}

/** Estimate counted Directus user tables for a recipe (includes `languages`). */
export function estimateRecipeCollections(moduleIds: string[]): {
  mono: number;
  multilocale: number;
} {
  let mono = 0;
  let multi = 0;
  for (const id of moduleIds) {
    const dir = moduleSchemaDir(id);
    if (!dir) continue;
    const monoN = countSchemaTables(path.join(dir, "snapshot.json"));
    const multiPath = path.join(dir, "snapshot.multilocale.json");
    const multiN = fs.existsSync(multiPath)
      ? countSchemaTables(multiPath)
      : monoN;
    mono += monoN;
    multi += multiN;
  }
  // `languages` is created for multilocales and counts toward the Core limit
  return { mono, multilocale: multi + 1 };
}

function demoOrigin(demo: DemoRecipeMeta): { demoUrl: string; cmsUrl: string } {
  const fromEnv = process.env.DKIT_DEMO_PUBLIC_ORIGIN?.replace(/\/$/, "");
  if (fromEnv === "local" || process.env.NODE_ENV === "development") {
    return {
      demoUrl: `http://localhost:${demo.nextPort}`,
      cmsUrl: `http://localhost:${demo.cmsPort}`,
    };
  }
  // Production www always uses public demo hosts (wildcard *.dkit.run → production host).
  if (process.env.PUBLIC_WWW_URL?.includes("dkit.run") || !fromEnv) {
    return {
      demoUrl: `https://${demo.host}`,
      cmsUrl: `https://${demo.cmsHost}`,
    };
  }
  return {
    demoUrl: `https://${demo.host}`,
    cmsUrl: `https://${demo.cmsHost}`,
  };
}

export function listRecipes(): RecipeDoc[] {
  const demos = loadDemoRecipes();
  const byId = new Map(demos.map((d) => [d.id, d]));
  const ids = new Set<string>([
    ...demos.map((d) => d.id),
    ...getRegistry()
      .items.filter((i) => (i as { type?: string }).type === "dkit:recipe")
      .map((i) => i.id),
  ]);

  const out: RecipeDoc[] = [];
  for (const id of ids) {
    const manifest = recipeManifest(id);
    if (!manifest) continue;
    const demo = byId.get(id) ?? null;
    const origins = demo
      ? demoOrigin(demo)
      : { demoUrl: "", cmsUrl: "" };
    const counts = estimateRecipeCollections(manifest.modules);
    out.push({
      id,
      title: manifest.title,
      description: manifest.description,
      version: manifest.version,
      access: manifest.access,
      modules: manifest.modules,
      demo,
      demoUrl: origins.demoUrl,
      cmsUrl: origins.cmsUrl,
      collectionsMono: counts.mono,
      collectionsMultilocale: counts.multilocale,
      directusLicense:
        counts.mono > DIRECTUS_CORE_COLLECTIONS_LIMIT
          ? "required"
          : counts.multilocale > DIRECTUS_CORE_COLLECTIONS_LIMIT
            ? "multilocale"
            : null,
    });
  }

  const order = demos.map((d) => d.id);
  out.sort((a, b) => {
    const ai = order.indexOf(a.id);
    const bi = order.indexOf(b.id);
    if (ai === -1 && bi === -1) return a.id.localeCompare(b.id);
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
  return out;
}

export function getRecipe(id: string): RecipeDoc | null {
  return listRecipes().find((r) => r.id === id) ?? null;
}

export function isPremiumRecipe(recipe: RecipeDoc): boolean {
  // Recipe manifests own access.tier — do not use isPremiumItem(..., remote: true);
  // that flag is for private registry fetches and would mark every recipe as paid.
  if (recipe.access?.tier === "premium") return true;
  if (recipe.access?.tier === "free") return false;
  return recipe.demo?.tier === "premium";
}
