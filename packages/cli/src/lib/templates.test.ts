import assert from "node:assert/strict";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { loadRegistryIndex } from "./registry.js";
import {
  isPagePrimarySlot,
  listModuleUiOptions,
  mergeBlockIds,
  pickDefaultSlotPrimary,
  resolveDefaultBlocksFromTemplates,
} from "./templates.js";

const registryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../registry",
);

describe("listModuleUiOptions", () => {
  it("lists blog components with defaults selected", async () => {
    const { index, root } = await loadRegistryIndex(registryRoot);
    const options = listModuleUiOptions("blog", index, root);
    const ids = options.map((o) => o.id);
    assert.ok(ids.includes("blog-list"));
    assert.ok(ids.includes("blog-list-cards"));
    assert.ok(ids.includes("blog-detail"));
    assert.equal(options.find((o) => o.id === "blog-list")?.isDefault, true);
    assert.equal(
      options.find((o) => o.id === "blog-list-cards")?.isDefault,
      false,
    );
    assert.equal(options.find((o) => o.id === "blog-detail")?.isDefault, true);
  });

  it("does not list cart blocks under products", async () => {
    const { index, root } = await loadRegistryIndex(registryRoot);
    const options = listModuleUiOptions("products", index, root);
    const ids = options.map((o) => o.id);
    assert.ok(ids.includes("product-list-cards"));
    assert.ok(ids.includes("product-detail"));
    assert.ok(!ids.some((id) => id.startsWith("cart-")));
  });
});

describe("resolveDefaultBlocksFromTemplates", () => {
  it("honors empty withBlocks (no defaults)", async () => {
    const { index, root } = await loadRegistryIndex(registryRoot);
    const blocks = resolveDefaultBlocksFromTemplates(
      "blog",
      index,
      root,
      {},
      [],
    );
    assert.deepEqual(blocks, []);
  });

  it("uses defaults when withBlocks is omitted", async () => {
    const { index, root } = await loadRegistryIndex(registryRoot);
    const blocks = resolveDefaultBlocksFromTemplates("blog", index, root, {});
    assert.deepEqual(blocks, ["blog-list", "blog-detail"]);
  });

  it("keeps non-slot defaultBlocks (menu-featured)", async () => {
    const { index, root } = await loadRegistryIndex(registryRoot);
    const blocks = resolveDefaultBlocksFromTemplates("menu", index, root, {});
    assert.deepEqual(blocks, [
      "menu-tabs",
      "menu-page",
      "menu-item-detail",
      "menu-featured",
    ]);
  });
});

describe("mergeBlockIds", () => {
  it("unions without duplicates", () => {
    assert.deepEqual(mergeBlockIds(["a", "b"], ["b", "c"]), ["a", "b", "c"]);
    assert.deepEqual(mergeBlockIds(undefined, ["x"]), ["x"]);
  });
});

describe("pickDefaultSlotPrimary", () => {
  it("prefers --template override over an existing primary", async () => {
    const { index, root } = await loadRegistryIndex(registryRoot);
    const picked = pickDefaultSlotPrimary(
      "list",
      ["blog-list", "blog-list-cards"],
      {
        existing: "blog-list",
        templateOverrides: { list: "blog-list-cards" },
        moduleId: "blog",
        index,
        registryRoot: root,
      },
    );
    assert.equal(picked, "blog-list-cards");
  });
});

describe("isPagePrimarySlot", () => {
  it("treats products list/detail as page slots, not embed", async () => {
    const { index, root } = await loadRegistryIndex(registryRoot);
    const opts = { moduleId: "products", index, registryRoot: root };
    assert.equal(isPagePrimarySlot("list", opts), true);
    assert.equal(isPagePrimarySlot("detail", opts), true);
    assert.equal(isPagePrimarySlot("embed", opts), false);
  });
});
