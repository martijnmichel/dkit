import assert from "node:assert/strict";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { expandRecipePlan, loadRecipe } from "./lib/recipes.js";
import { loadRegistryIndex } from "./lib/registry.js";
import { getBundledRegistryRoot } from "./lib/paths.js";

const monorepoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);

describe("shared install core", () => {
  it("resolves registry root (monorepo or vendor)", () => {
    process.env.DKIT_MONOREPO_ROOT = monorepoRoot;
    const root = getBundledRegistryRoot();
    assert.ok(root.includes("registry"), root);
  });

  it("expandRecipePlan returns modules + blocks for blog", async () => {
    process.env.DKIT_MONOREPO_ROOT = monorepoRoot;
    const { index, root } = await loadRegistryIndex(undefined);
    const recipe = await loadRecipe("blog", root, null);
    const plan = expandRecipePlan(recipe.manifest, index, root);
    assert.ok(plan.modules.includes("blog") || plan.modules.length >= 1);
    assert.ok(Array.isArray(plan.blocks));
    assert.ok(plan.blocks.length >= 1);
  });

  it("installRecipeProject is exported from package entry", async () => {
    const mod = await import("./index.js");
    assert.equal(typeof mod.installRecipeProject, "function");
    assert.equal(typeof mod.installModulesBatch, "function");
    assert.equal(typeof mod.writeRecipeSite, "function");
  });
});
