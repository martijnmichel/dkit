import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  countedTableNamesFromCollections,
  countedTableNamesFromRestSchema,
  DIRECTUS_CORE_COLLECTIONS_LIMIT,
  formatCollectionHeadroomError,
  prefixCountedTables,
  type CollectionHeadroom,
} from "./license.js";

describe("countedTableNamesFromRestSchema", () => {
  it("counts tables and skips folders", () => {
    const names = countedTableNamesFromRestSchema({
      format: "dkit.rest",
      collections: [
        { collection: "menu", schema: null, meta: {} },
        { collection: "menus", schema: {}, meta: {} },
        { collection: "menus_translations", schema: {}, meta: {} },
      ],
    });
    assert.deepEqual(names, ["menus", "menus_translations"]);
  });

  it("returns empty for non-rest payloads", () => {
    assert.deepEqual(countedTableNamesFromRestSchema({ version: 1 }), []);
  });
});

describe("countedTableNamesFromCollections", () => {
  it("dedupes", () => {
    const names = countedTableNamesFromCollections([
      { collection: "a", schema: {} },
      { collection: "a", schema: {} },
      { collection: "b", schema: null },
    ]);
    assert.deepEqual(names, ["a"]);
  });
});

describe("prefixCountedTables", () => {
  it("prefixes once", () => {
    assert.deepEqual(prefixCountedTables(["menus", "dkit_pages"], "dkit_"), [
      "dkit_menus",
      "dkit_pages",
    ]);
  });
});

describe("formatCollectionHeadroomError", () => {
  it("mentions core limit and OIG", () => {
    const headroom: CollectionHeadroom = {
      major: 12,
      applies: true,
      ok: false,
      limit: DIRECTUS_CORE_COLLECTIONS_LIMIT,
      usage: 20,
      needed: 8,
      projected: 28,
      missing: ["dkit_faq_items"],
      license: null,
    };
    const msg = formatCollectionHeadroomError(headroom);
    assert.match(msg, /28\/25/);
    assert.match(msg, /directus\.com\/oig/);
  });
});
