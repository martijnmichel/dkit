import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import path from "node:path";

/**
 * Guard: www create job must call shared installRecipeProject — not a local stub installer.
 */
describe("www create job uses shared install", () => {
  it("imports installRecipeProject from @dkit/install", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(path.join(here, "jobs.ts"), "utf8");
    assert.match(src, /from ["']@dkit\/install["']/);
    assert.match(src, /installRecipeProject\(/);
    assert.doesNotMatch(src, /writeMinimalNextApp/);
  });
});
