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
    assert.ok(
      plan.modules.indexOf("products") < plan.modules.indexOf("cart"),
      "products schema must apply before cart relations",
    );
    assert.deepEqual(plan.skippedInstalled, []);
    assert.ok(plan.blocks.some((b) => b.startsWith("product-")));
    assert.ok(plan.blocks.some((b) => b.startsWith("cart-")));
  });

  it("skips products module when already in dkit.json (keeps carousel peers)", async () => {
    const { index, root } = await loadRegistryIndex(registryRoot);
    const plan = resolveInstallPlan("cart", index, root, {
      installedModules: ["products"],
    });
    assert.deepEqual(plan.modules, ["cart"]);
    assert.deepEqual(plan.skippedInstalled, ["products"]);
    // cart-page still pulls product carousel/card UI even when the products
    // module itself is skipped (already installed).
    assert.ok(plan.blocks.some((b) => b.startsWith("product-carousel-")));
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
