import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  copyFixture,
  exists,
  readJson,
  readText,
  runDkit,
} from "../../../cli/test/helpers/install-harness.js";

const ADD_BLOG = [
  "add",
  "blog",
  "--ui-only",
  "--force",
  "--yes",
  "--path",
  "/blog",
] as const;

type InstalledConfig = {
  modules?: {
    blog?: {
      basePath?: string;
      blocks?: string[];
      slots?: Record<string, string>;
    };
  };
  collectionPrefix?: string;
  multilocale?: boolean;
  localeFolder?: string;
};

describe("dkit add blog --ui-only (next fixture)", () => {
  it("writes lib, UI, routes, styles, and updates dkit.json", () => {
    const root = copyFixture("next-minimal");
    const result = runDkit(root, [...ADD_BLOG, "--prefix", "dkit_"]);
    assert.equal(
      result.status,
      0,
      `cli failed:\n${result.stdout}\n${result.stderr}`,
    );

    assert.ok(exists(root, "lib/dkit/blog.ts"));
    assert.ok(exists(root, "lib/dkit/blog.types.ts"));
    const blogLib = readText(root, "lib/dkit/blog.ts");
    assert.match(blogLib, /from "\.\/blog\.types"/);
    assert.match(blogLib, /getBlogPosts/);
    assert.doesNotMatch(blogLib, /from "\.\/types"/);
    assert.doesNotMatch(blogLib, /@\/lib\/dkit\/i18n/);

    for (const rel of [
      "lib/dkit/client.ts",
      "lib/dkit/schema.ts",
      "lib/dkit/helpers.ts",
      "lib/dkit/paths.ts",
      "lib/dkit/config.ts",
      "lib/dkit/locale.ts",
      "lib/dkit/i18n.ts",
    ]) {
      assert.ok(exists(root, rel), `missing ${rel}`);
    }

    assert.ok(exists(root, "components/dkit/blog/list.tsx"));
    assert.ok(exists(root, "components/dkit/blog/detail.tsx"));
    assert.match(
      readText(root, "components/dkit/blog/list.tsx"),
      /@\/lib\/dkit\/blog/,
    );

    assert.ok(exists(root, "app/blog/page.tsx"));
    assert.ok(exists(root, "app/blog/[slug]/page.tsx"));
    assert.match(
      readText(root, "app/blog/page.tsx"),
      /@\/components\/dkit\/blog\/list/,
    );
    assert.match(
      readText(root, "app/blog/[slug]/page.tsx"),
      /@\/components\/dkit\/blog\/detail/,
    );

    assert.ok(exists(root, "styles/dkit/prose.css"));
    assert.ok(exists(root, "styles/dkit/layout.css"));
    assert.ok(exists(root, "styles/dkit/minimal.css"));

    const config = readJson<InstalledConfig>(root, "dkit.json");
    assert.equal(config.collectionPrefix, "dkit_");
    assert.equal(config.modules?.blog?.basePath, "/blog");
    assert.ok(config.modules?.blog?.blocks?.includes("blog-list"));
    assert.ok(config.modules?.blog?.blocks?.includes("blog-detail"));
    assert.equal(config.modules?.blog?.slots?.list, "blog-list");
    assert.equal(config.modules?.blog?.slots?.detail, "blog-detail");
  });
});

describe("dkit add blog --ui-only (next-intl fixture)", () => {
  it("writes multilocales lib and locale-prefixed routes", () => {
    const root = copyFixture("next-intl-minimal");
    const result = runDkit(root, [...ADD_BLOG, "--prefix", "ml_"]);
    assert.equal(
      result.status,
      0,
      `cli failed:\n${result.stdout}\n${result.stderr}`,
    );

    assert.ok(exists(root, "lib/dkit/blog.ts"));
    assert.ok(exists(root, "lib/dkit/blog.types.ts"));
    const blogLib = readText(root, "lib/dkit/blog.ts");
    assert.match(blogLib, /from "\.\/blog\.types"/);
    assert.match(blogLib, /@\/lib\/dkit\/i18n/);
    assert.match(blogLib, /withLocale|resolveLocale/);
    assert.match(blogLib, /getBlogPosts/);

    const locale = readText(root, "lib/dkit/locale.ts");
    assert.match(locale, /next-intl\/server/);
    assert.ok(exists(root, "lib/dkit/i18n.ts"));
    assert.match(readText(root, "lib/dkit/i18n.ts"), /resolveLocale/);

    assert.ok(exists(root, "components/dkit/blog/list.tsx"));
    assert.ok(exists(root, "components/dkit/blog/detail.tsx"));

    assert.ok(exists(root, "app/[locale]/blog/page.tsx"));
    assert.ok(exists(root, "app/[locale]/blog/[slug]/page.tsx"));
    assert.equal(exists(root, "app/blog/page.tsx"), false);

    const indexPage = readText(root, "app/[locale]/blog/page.tsx");
    assert.match(indexPage, /@\/components\/dkit\/blog\/list/);
    assert.match(indexPage, /setRequestLocale|params/);

    assert.ok(exists(root, "styles/dkit/prose.css"));
    assert.ok(exists(root, "styles/dkit/layout.css"));
    assert.ok(exists(root, "styles/dkit/minimal.css"));

    const config = readJson<InstalledConfig>(root, "dkit.json");
    assert.equal(config.multilocale, true);
    assert.equal(config.localeFolder, "[locale]");
    assert.equal(config.collectionPrefix, "ml_");
    assert.equal(config.modules?.blog?.basePath, "/blog");
    assert.ok(config.modules?.blog?.blocks?.includes("blog-list"));
  });
});
