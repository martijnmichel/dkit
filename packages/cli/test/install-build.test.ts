import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FREE_MODULES,
  copyFixture,
  exists,
  installAllFreeModules,
  linkExampleNodeModules,
  readText,
  runNextBuild,
} from "./helpers/install-harness.js";

describe("dkit add all free modules + next build", () => {
  it("next fixture: install every free module then next build typechecks", () => {
    const root = copyFixture("next-minimal");
    const install = installAllFreeModules(root, ["--prefix", "dkit_"]);
    assert.equal(
      install.status,
      0,
      `install failed:\n${install.stdout}\n${install.stderr}`,
    );

    for (const id of FREE_MODULES) {
      assert.ok(exists(root, `lib/dkit/${id}.ts`), `missing lib/dkit/${id}.ts`);
      assert.ok(
        exists(root, `lib/dkit/${id}.types.ts`),
        `missing lib/dkit/${id}.types.ts`,
      );
    }
    assert.ok(exists(root, "lib/dkit/schema.ts"));
    assert.match(
      readText(root, "lib/dkit/schema.ts"),
      /site_settings/,
      "settings singleton should appear in Schema when settings is installed",
    );
    assert.doesNotMatch(
      readText(root, "lib/dkit/blog.ts"),
      /@\/lib\/dkit\/i18n/,
      "single-locale blog should not import i18n helpers",
    );

    linkExampleNodeModules(root, "next");
    const build = runNextBuild(root);
    assert.equal(
      build.status,
      0,
      `next build failed:\n${build.stdout}\n${build.stderr}`,
    );
  });

  it("next-intl fixture: install every free module then next build typechecks", () => {
    const root = copyFixture("next-intl-minimal");
    const install = installAllFreeModules(root, ["--prefix", "ml_"]);
    assert.equal(
      install.status,
      0,
      `install failed:\n${install.stdout}\n${install.stderr}`,
    );

    for (const id of FREE_MODULES) {
      assert.ok(exists(root, `lib/dkit/${id}.ts`), `missing lib/dkit/${id}.ts`);
    }
    assert.ok(exists(root, "lib/dkit/i18n.ts"));
    assert.match(
      readText(root, "lib/dkit/i18n.ts"),
      /requireLocaleTranslationBySlug/,
    );
    assert.match(
      readText(root, "lib/dkit/blog.ts"),
      /requireLocaleTranslationBySlug/,
    );
    assert.doesNotMatch(
      readText(root, "lib/dkit/blog.ts"),
      /translations:\s*\{\s*_and:/,
      "slug filters must use flat relational shape, not nested _and",
    );
    assert.match(readText(root, "lib/dkit/schema.ts"), /site_settings/);

    linkExampleNodeModules(root, "next-intl");
    const build = runNextBuild(root);
    assert.equal(
      build.status,
      0,
      `next build failed:\n${build.stdout}\n${build.stderr}`,
    );
  });
});
