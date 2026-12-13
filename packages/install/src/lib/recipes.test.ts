import assert from "node:assert/strict";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { loadRegistryIndex } from "./registry.js";
import { expandRecipePlan, loadRecipe, recipeSupportsMultilocale } from "./recipes.js";

const registryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../registry",
);

describe("recipes", () => {
  it("loads blog recipe and expands modules", async () => {
    const { index, root } = await loadRegistryIndex(registryRoot);
    const recipe = await loadRecipe("blog", registryRoot);
    assert.equal(recipe.manifest.id, "blog");
    assert.equal(recipeSupportsMultilocale(recipe.manifest), true);
    assert.ok(recipe.seedOverlays.navigation);
    assert.ok(recipe.seedOverlays.settings);
    assert.ok(recipe.seedOverlays.pages);
    assert.ok(recipe.seedOverlays.blog);
    assert.equal(recipe.navigationSeedPath, recipe.seedOverlays.navigation);

    const plan = expandRecipePlan(recipe.manifest, index, root);
    assert.ok(plan.modules.includes("blog"));
    assert.ok(plan.modules.includes("settings"));
    assert.ok(plan.blocks.includes("blog-list"));
    assert.equal(plan.moduleBasePaths.blog, "/blog");
    assert.equal(plan.moduleBasePaths.pages, "/pages");
  });
});
