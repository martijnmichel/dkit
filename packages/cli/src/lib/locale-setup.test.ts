import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import {
  canScaffoldNextIntl,
  detectNextIntlSetup,
  scaffoldNextIntl,
} from "./locale-setup.js";

function tmpProject(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "dkit-locale-"));
}

describe("detectNextIntlSetup / canScaffoldNextIntl", () => {
  it("detects missing setup on a plain app dir", () => {
    const root = tmpProject();
    fs.mkdirSync(path.join(root, "app"));
    fs.writeFileSync(path.join(root, "app", "page.tsx"), "export default function Page(){return null}");
    assert.equal(detectNextIntlSetup(root), false);
    assert.equal(canScaffoldNextIntl(root), true);
  });

  it("blocks scaffold when middleware already exists", () => {
    const root = tmpProject();
    fs.mkdirSync(path.join(root, "app"));
    fs.writeFileSync(
      path.join(root, "middleware.ts"),
      `export function middleware() { return null }\n`,
    );
    assert.equal(canScaffoldNextIntl(root), false);
  });

  it("detects existing i18n/request.ts", () => {
    const root = tmpProject();
    fs.mkdirSync(path.join(root, "i18n"), { recursive: true });
    fs.writeFileSync(path.join(root, "i18n", "request.ts"), "export default {}");
    assert.equal(detectNextIntlSetup(root), true);
    assert.equal(canScaffoldNextIntl(root), false);
  });
});

describe("scaffoldNextIntl", () => {
  it("moves page under [locale] and writes i18n files", () => {
    const root = tmpProject();
    const app = path.join(root, "app");
    fs.mkdirSync(app);
    fs.writeFileSync(
      path.join(app, "page.tsx"),
      `export default function Page() { return <main>hi</main>; }\n`,
    );
    fs.writeFileSync(
      path.join(app, "layout.tsx"),
      `export default function Root({ children }: { children: React.ReactNode }) {
  return <html><body>{children}</body></html>;
}
`,
    );
    fs.writeFileSync(path.join(app, "globals.css"), "body{}");
    fs.writeFileSync(
      path.join(root, "next.config.ts"),
      `import type { NextConfig } from "next";\nconst nextConfig: NextConfig = {};\nexport default nextConfig;\n`,
    );
    fs.writeFileSync(
      path.join(root, "package.json"),
      JSON.stringify({
        name: "tmp",
        dependencies: { next: "16.5.1" },
      }),
    );

    const result = scaffoldNextIntl(root, { defaultLocale: "en-US" });
    assert.ok(fs.existsSync(path.join(root, "i18n", "routing.ts")));
    assert.ok(fs.existsSync(path.join(root, "i18n", "request.ts")));
    assert.ok(fs.existsSync(path.join(root, "middleware.ts")));
    assert.ok(fs.existsSync(path.join(app, "[locale]", "page.tsx")));
    assert.ok(fs.existsSync(path.join(app, "[locale]", "layout.tsx")));
    assert.ok(!fs.existsSync(path.join(app, "page.tsx")));
    assert.ok(!fs.existsSync(path.join(app, "layout.tsx")));
    const nextConfig = fs.readFileSync(path.join(root, "next.config.ts"), "utf8");
    assert.match(nextConfig, /next-intl\/plugin/);
    const request = fs.readFileSync(path.join(root, "i18n", "request.ts"), "utf8");
    assert.match(request, /next\/root-params/);
    assert.doesNotMatch(request, /requestLocale/);
    const localeLayout = fs.readFileSync(
      path.join(app, "[locale]", "layout.tsx"),
      "utf8",
    );
    assert.doesNotMatch(localeLayout, /setRequestLocale/);
    assert.match(localeLayout, /<html/);
    assert.ok(result.files.length > 0);
  });
});
