import fs from "node:fs";
import path from "node:path";
import {
  getRegistry,
  isPremiumItem,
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
  if (recipe.access?.tier === "premium" || recipe.demo?.tier === "premium") {
    return true;
  }
  return isPremiumItem({
    id: recipe.id,
    type: "dkit:recipe",
    title: recipe.title,
    description: recipe.description,
    version: recipe.version,
    access: recipe.access,
    remote: true,
  });
}
