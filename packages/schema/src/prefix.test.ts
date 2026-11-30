import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applyCollectionPrefixToSeed } from "./prefix.js";

describe("applyCollectionPrefixToSeed", () => {
  it("prefixes item map keys and M2A junction collection values", () => {
    const out = applyCollectionPrefixToSeed(
      {
        items: {
          block_hero: [{ id: "h1", heading: "Hi" }],
          builder_pages_blocks: [
            {
              id: 1,
              builder_pages_id: "p1",
              collection: "block_hero",
              item: "h1",
              sort: 1,
            },
          ],
        },
      },
      "dkit_",
    );

    assert.ok(out.items?.dkit_block_hero);
    assert.ok(out.items?.dkit_builder_pages_blocks);
    assert.equal(
      out.items!.dkit_builder_pages_blocks![0]!.collection,
      "dkit_block_hero",
    );
    assert.equal(out.items!.dkit_builder_pages_blocks![0]!.item, "h1");
  });

  it("leaves seed unchanged when prefix is empty", () => {
    const seed = {
      items: {
        block_hero: [{ id: "h1" }],
        builder_pages_blocks: [{ collection: "block_hero", item: "h1" }],
      },
    };
    const out = applyCollectionPrefixToSeed(seed, "");
    assert.equal(out.items!.builder_pages_blocks![0]!.collection, "block_hero");
    assert.ok(out.items!.block_hero);
  });
});
