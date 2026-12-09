import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import {
  stripLocaleSwitcherFromSiteShell,
  writeSharedUi,
} from "./write-shared-ui.js";

function tmpProject(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "dkit-shared-ui-"));
}

const aliases = { components: "@/components/dkit", lib: "@/lib/dkit" };

describe("writeSharedUi", () => {
  it("copies shadcn locale-switcher", () => {
    const root = tmpProject();
    const dest = writeSharedUi(root, "locale-switcher", {
      framework: "next",
      uiAdapter: "shadcn",
      aliases,
    });
    assert.equal(dest, path.join(root, "components/dkit/locale-switcher.tsx"));
    const src = fs.readFileSync(dest, "utf8");
    assert.match(src, /export function LocaleSwitcher/);
    assert.match(src, /border-input/);
    assert.doesNotMatch(src, /dkit-locale-switcher/);
  });

  it("copies minimal locale-switcher", () => {
    const root = tmpProject();
    const dest = writeSharedUi(root, "locale-switcher", {
      framework: "next",
      uiAdapter: "minimal",
      aliases,
    });
    const src = fs.readFileSync(dest, "utf8");
    assert.match(src, /dkit-locale-switcher/);
    assert.doesNotMatch(src, /border-input/);
  });

  it("rejects unknown ids", () => {
    const root = tmpProject();
    assert.throws(
      () =>
        writeSharedUi(root, "not-a-thing", {
          framework: "next",
          uiAdapter: "shadcn",
          aliases,
        }),
      /Unknown shared UI id/,
    );
  });
});

describe("stripLocaleSwitcherFromSiteShell", () => {
  it("removes import and usage", () => {
    const input = `import type { ReactNode } from "react";
import { NavHeader } from "@/components/dkit/navigation/nav-header";
import { LocaleSwitcher } from "@/components/dkit/locale-switcher";

export async function SiteShell({ children }: { children: ReactNode }) {
  return (
    <header>
      <NavHeader />
      <LocaleSwitcher />
    </header>
  );
}
`;
    const out = stripLocaleSwitcherFromSiteShell(input);
    assert.doesNotMatch(out, /LocaleSwitcher/);
    assert.doesNotMatch(out, /locale-switcher/);
    assert.match(out, /NavHeader/);
  });

  it("is a no-op when absent", () => {
    const input = `import { NavHeader } from "@/components/dkit/navigation/nav-header";\n<NavHeader />\n`;
    assert.equal(stripLocaleSwitcherFromSiteShell(input), input);
  });
});
