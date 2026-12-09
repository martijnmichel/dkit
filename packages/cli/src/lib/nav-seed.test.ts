import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeNavSeedItems } from "./nav-seed.js";

describe("normalizeNavSeedItems", () => {
  it("wraps flat recipe nav into translations for multilocales", () => {
    const out = normalizeNavSeedItems(
      {
        nav_menus: [
          {
            id: "m1",
            status: "published",
            key: "primary",
            name: "Primary",
            description: "Header",
          },
        ],
        nav_items: [
          {
            id: "i1",
            status: "published",
            menu: "m1",
            label: "Blog",
            href: "/blog",
            sort: 1,
          },
        ],
      },
      { multilocale: true, defaultLocale: "en" },
    );

    assert.deepEqual(out.nav_menus?.[0]?.translations, [
      { languages_code: "en", name: "Primary", description: "Header" },
    ]);
    assert.equal(out.nav_menus?.[0]?.name, undefined);
    assert.deepEqual(out.nav_items?.[0]?.translations, [
      { languages_code: "en", label: "Blog", href: "/blog" },
    ]);
    assert.equal(out.nav_items?.[0]?.label, undefined);
  });

  it("leaves multilocales seed alone when already translated", () => {
    const translations = [
      { languages_code: "en-US", label: "Blog", href: "/blog" },
    ];
    const out = normalizeNavSeedItems(
      {
        nav_items: [
          {
            id: "i1",
            status: "published",
            translations,
          },
        ],
      },
      { multilocale: true, defaultLocale: "en" },
    );
    assert.equal(out.nav_items?.[0]?.translations, translations);
  });

  it("flattens translations when multilocales is off", () => {
    const out = normalizeNavSeedItems(
      {
        nav_items: [
          {
            id: "i1",
            status: "published",
            translations: [
              { languages_code: "en-US", label: "Blog", href: "/blog" },
            ],
          },
        ],
      },
      { multilocale: false, defaultLocale: "en" },
    );
    assert.equal(out.nav_items?.[0]?.label, "Blog");
    assert.equal(out.nav_items?.[0]?.href, "/blog");
    assert.equal(out.nav_items?.[0]?.translations, undefined);
  });
});
