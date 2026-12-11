import assert from "node:assert/strict";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { loadRegistryIndex, resolveInstallPlan } from "./registry.js";

const registryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../registry",
);

describe("resolveInstallPlan — installed deps", () => {
  it("includes products when adding cart with nothing installed", async () => {
    const { index, root } = await loadRegistryIndex(registryRoot);
    const plan = resolveInstallPlan("cart", index, root, {});
    assert.ok(plan.modules.includes("cart"));
    assert.ok(plan.modules.includes("products"));
    assert.deepEqual(plan.skippedInstalled, []);
    assert.ok(plan.blocks.some((b) => b.startsWith("product-")));
    assert.ok(plan.blocks.some((b) => b.startsWith("cart-")));
  });

  it("skips products entirely when already in dkit.json", async () => {
    const { index, root } = await loadRegistryIndex(registryRoot);
    const plan = resolveInstallPlan("cart", index, root, {
      installedModules: ["products"],
    });
    assert.deepEqual(plan.modules, ["cart"]);
    assert.deepEqual(plan.skippedInstalled, ["products"]);
    assert.ok(plan.blocks.every((b) => !b.startsWith("product-")));
    assert.ok(plan.blocks.some((b) => b.startsWith("cart-")));
  });

  it("still installs products when explicitly requested", async () => {
    const { index, root } = await loadRegistryIndex(registryRoot);
    const plan = resolveInstallPlan("products", index, root, {
      installedModules: ["products"],
    });
    assert.ok(plan.modules.includes("products"));
    assert.deepEqual(plan.skippedInstalled, []);
  });
});
