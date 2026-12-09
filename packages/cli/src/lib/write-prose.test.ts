import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import {
  ensureProseCssImport,
  proseImportFromGlobals,
} from "./write-prose.js";

describe("proseImportFromGlobals", () => {
  it("resolves from app/globals.css", () => {
    assert.equal(
      proseImportFromGlobals("app/globals.css"),
      '@import "../styles/dkit/prose.css";',
    );
  });
});

describe("ensureProseCssImport", () => {
  it("inserts import after existing @import block", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "dkit-prose-"));
    const app = path.join(root, "app");
    fs.mkdirSync(app);
    fs.writeFileSync(
      path.join(app, "globals.css"),
      `@import "tailwindcss";\n@import "tw-animate-css";\n\n:root { color: red; }\n`,
    );

    const res = ensureProseCssImport(root);
    assert.equal(res.patched, "app/globals.css");
    const css = fs.readFileSync(path.join(app, "globals.css"), "utf8");
    assert.match(css, /@import "tailwindcss";/);
    assert.match(css, /@import "\.\.\/styles\/dkit\/prose\.css";/);
    assert.ok(
      css.indexOf('prose.css";') < css.indexOf(":root"),
      "prose import should stay with the import block",
    );

    const again = ensureProseCssImport(root);
    assert.equal(again.skipped, "app/globals.css");
  });
});
