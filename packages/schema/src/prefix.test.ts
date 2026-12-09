import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyCollectionPrefixToSeed,
  remapSeedTranslationLocales,
} from "./prefix.js";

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

describe("remapSeedTranslationLocales", () => {
  it("rewrites nested languages_code to the project default locale", () => {
    const out = remapSeedTranslationLocales(
      {
        items: {
          posts: [
            {
              id: "1",
              translations: [
                { languages_code: "en-US", title: "Hello", slug: "hello" },
              ],
            },
          ],
          categories: [
            {
              id: "c1",
              translations: [{ languages_code: "nl-NL", title: "Cat", slug: "cat" }],
            },
          ],
        },
      },
      "it",
    );

    assert.equal(
      (out.items!.posts![0]!.translations as Array<{ languages_code: string }>)[0]!
        .languages_code,
      "it",
    );
    assert.equal(
      (
        out.items!.categories![0]!.translations as Array<{ languages_code: string }>
      )[0]!.languages_code,
      "it",
    );
    assert.equal(
      (out.items!.posts![0]!.translations as Array<{ title: string }>)[0]!.title,
      "Hello",
    );
  });

  it("collapses multiple translation rows to one for defaultLocale", () => {
    const out = remapSeedTranslationLocales(
      {
        items: {
          posts: [
            {
              id: "1",
              translations: [
                { languages_code: "en-US", title: "Hello" },
                { languages_code: "nl-NL", title: "Hallo" },
                { languages_code: "it", title: "Ciao" },
              ],
            },
          ],
        },
      },
      "it",
    );

    const translations = out.items!.posts![0]!.translations as Array<{
      languages_code: string;
      title: string;
    }>;
    assert.equal(translations.length, 1);
    assert.equal(translations[0]!.languages_code, "it");
    assert.equal(translations[0]!.title, "Ciao");
  });
});
