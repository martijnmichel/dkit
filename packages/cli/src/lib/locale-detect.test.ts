import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { detectNextIntlLocales } from "./locale-detect.js";

function tmpProject(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "dkit-locale-detect-"));
}

describe("detectNextIntlLocales", () => {
  it("returns null when routing.ts is missing", () => {
    const root = tmpProject();
    assert.equal(detectNextIntlLocales(root), null);
  });

  it("parses locales and defaultLocale from i18n/routing.ts", () => {
    const root = tmpProject();
    fs.mkdirSync(path.join(root, "i18n"), { recursive: true });
    fs.writeFileSync(
      path.join(root, "i18n", "routing.ts"),
      `import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "nl", "de"],
  defaultLocale: "en",
});
`,
    );

    assert.deepEqual(detectNextIntlLocales(root), {
      locales: ["en", "nl", "de"],
      defaultLocale: "en",
    });
  });

  it("reads src/i18n/routing.ts when present", () => {
    const root = tmpProject();
    fs.mkdirSync(path.join(root, "src", "i18n"), { recursive: true });
    fs.writeFileSync(
      path.join(root, "src", "i18n", "routing.ts"),
      `export const routing = {
  locales: ['it', 'fr'],
  defaultLocale: 'it',
};
`,
    );

    assert.deepEqual(detectNextIntlLocales(root), {
      locales: ["it", "fr"],
      defaultLocale: "it",
    });
  });
});
