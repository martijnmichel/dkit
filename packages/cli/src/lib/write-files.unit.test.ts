import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import type { DkitProjectConfig } from "@dkit/shared";
import { loadItem, resolveModuleArtifacts } from "./registry.js";
import { writeBlockUi, writeModuleLib } from "./write-files.js";

function tmpProject(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "dkit-write-"));
}

function baseConfig(
  overrides: Partial<DkitProjectConfig> = {},
): DkitProjectConfig {
  return {
    framework: "next",
    uiAdapter: "minimal",
    aliases: {
      components: "@/components/dkit",
      lib: "@/lib/dkit",
    },
    tailwind: true,
    collectionPrefix: "dkit_",
    multilocale: false,
    defaultLocale: "en-US",
    localeAdapter: "none",
    collections: {},
    modules: {},
    ...overrides,
  };
}

describe("writeModuleLib", () => {
  it("copies blog lib/types and rewrites ./types imports", async () => {
    const root = tmpProject();
    const config = baseConfig();
    const loaded = await loadItem("blog", undefined, "next");
    assert.equal(loaded.kind, "module");
    if (loaded.kind !== "module") return;

    const written = writeModuleLib(root, config, loaded.item);
    assert.ok(written.some((p) => p.endsWith(`${path.sep}blog.ts`)));
    assert.ok(written.some((p) => p.endsWith(`${path.sep}blog.types.ts`)));

    const lib = fs.readFileSync(path.join(root, "lib/dkit/blog.ts"), "utf8");
    assert.match(lib, /from "\.\/blog\.types"/);
    assert.doesNotMatch(lib, /from "\.\/types"/);
    assert.match(lib, /getBlogPosts/);
  });

  it("installs multilocales overlay lib when multilocale is on", async () => {
    const root = tmpProject();
    const config = baseConfig({
      multilocale: true,
      localeAdapter: "next-intl",
      localeFolder: "[locale]",
      collectionPrefix: "ml_",
    });
    const loaded = await loadItem("blog", undefined, "next");
    assert.equal(loaded.kind, "module");
    if (loaded.kind !== "module") return;

    const mod = resolveModuleArtifacts(loaded.item, config);
    writeModuleLib(root, config, mod);

    const lib = fs.readFileSync(path.join(root, "lib/dkit/blog.ts"), "utf8");
    assert.match(lib, /from "\.\/blog\.types"/);
    assert.match(lib, /@\/lib\/dkit\/i18n/);
    assert.match(lib, /pickTranslation|resolveLocale/);
  });
});

describe("writeBlockUi", () => {
  it("writes shortened minimal UI files under components/dkit/blog", async () => {
    const root = tmpProject();
    const config = baseConfig();

    const list = await loadItem("blog-list", undefined, "next", "minimal");
    assert.equal(list.kind, "block");
    if (list.kind !== "block") return;

    const { written, skipped } = writeBlockUi(root, config, list.item, true);
    assert.equal(skipped.length, 0);
    assert.ok(written.some((p) => p.endsWith(`${path.sep}list.tsx`)));
    assert.ok(fs.existsSync(path.join(root, "components/dkit/blog/list.tsx")));
    assert.match(
      fs.readFileSync(path.join(root, "components/dkit/blog/list.tsx"), "utf8"),
      /@\/lib\/dkit\/blog/,
    );

    const detail = await loadItem("blog-detail", undefined, "next", "minimal");
    assert.equal(detail.kind, "block");
    if (detail.kind !== "block") return;
    writeBlockUi(root, config, detail.item, true);
    assert.ok(
      fs.existsSync(path.join(root, "components/dkit/blog/detail.tsx")),
    );
  });
});
