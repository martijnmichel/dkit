import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { recipeSourceCacheKey } from "./recipe-source-cache";

describe("recipeSourceCacheKey", () => {
  it("is stable for same recipe+preset+locale", () => {
    const a = recipeSourceCacheKey({
      recipeId: "blog",
      preset: "abc123preset",
      multilocales: false,
    });
    const b = recipeSourceCacheKey({
      recipeId: "blog",
      preset: "abc123preset",
      multilocales: false,
    });
    assert.equal(a, b);
    assert.match(a, /^v3_blog_mono_/);
  });

  it("changes when preset or multilocales change", () => {
    const base = recipeSourceCacheKey({
      recipeId: "blog",
      preset: "preset-a",
      multilocales: false,
    });
    const otherPreset = recipeSourceCacheKey({
      recipeId: "blog",
      preset: "preset-b",
      multilocales: false,
    });
    const ml = recipeSourceCacheKey({
      recipeId: "blog",
      preset: "preset-a",
      multilocales: true,
    });
    assert.notEqual(base, otherPreset);
    assert.notEqual(base, ml);
    assert.match(ml, /_ml_/);
  });
});
