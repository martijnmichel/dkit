import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import {
  ensureLayoutCssImport,
  layoutImportFromGlobals,
} from "./write-layout.js";

describe("layoutImportFromGlobals", () => {
  it("resolves from app/globals.css", () => {
    assert.equal(
      layoutImportFromGlobals("app/globals.css"),
      '@import "../styles/dkit/layout.css";',
    );
  });
});

describe("ensureLayoutCssImport", () => {
  it("inserts import after existing @import block", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "dkit-layout-"));
    const app = path.join(root, "app");
    fs.mkdirSync(app);
    fs.writeFileSync(
      path.join(app, "globals.css"),
      `@import "tailwindcss";\n@import "tw-animate-css";\n\n:root { color: red; }\n`,
    );

    const res = ensureLayoutCssImport(root);
    assert.equal(res.patched, "app/globals.css");
    const css = fs.readFileSync(path.join(app, "globals.css"), "utf8");
    assert.match(css, /@import "tailwindcss";/);
    assert.match(css, /@import "\.\.\/styles\/dkit\/layout\.css";/);
    assert.doesNotMatch(css, /@utility\s+container/);
    assert.ok(
      css.indexOf('layout.css";') < css.indexOf(":root"),
      "layout import should stay with the import block",
    );

    const again = ensureLayoutCssImport(root);
    assert.equal(again.skipped, "app/globals.css");
  });
});
