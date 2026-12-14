import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, it } from "node:test";
import {
  applyShadcnThemeTokens,
  resolveShadcnInitUrl,
  snapshotShadcnThemeTokens,
} from "./apply-shadcn-theme.js";

const dirs: string[] = [];

function tmpDir(): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "dkit-theme-"));
  dirs.push(d);
  return d;
}

afterEach(() => {
  while (dirs.length) {
    const d = dirs.pop()!;
    fs.rmSync(d, { recursive: true, force: true });
  }
});

describe("resolveShadcnInitUrl", () => {
  it("builds init URL for named styles", () => {
    const url = resolveShadcnInitUrl("nova");
    assert.match(url, /^https:\/\/ui\.shadcn\.com\/init\?/);
    assert.match(url, /style=nova/);
    assert.match(url, /base=base/);
  });

  it("passes through init URLs and ensures base", () => {
    const url = resolveShadcnInitUrl(
      "https://ui.shadcn.com/init?style=lyra&baseColor=neutral",
    );
    assert.match(url, /base=base/);
    assert.match(url, /style=lyra/);
  });

  it("decodes opaque create codes", () => {
    const url = resolveShadcnInitUrl("b2fA");
    assert.match(url, /style=nova/);
    assert.match(url, /font=geist/);
  });
});

describe("applyShadcnThemeTokens", () => {
  it("upserts :root Theme Tokens into globals.css", () => {
    const dir = tmpDir();
    const app = path.join(dir, "app");
    fs.mkdirSync(app);
    fs.writeFileSync(
      path.join(app, "globals.css"),
      `@import "tailwindcss";\n\n:root {\n  --background: old;\n}\n`,
      "utf8",
    );
    const res = applyShadcnThemeTokens(dir, {
      light: {
        background: "oklch(1 0 0)",
        foreground: "oklch(0.148 0.004 228.8)",
        primary: "oklch(0.457 0.24 277.023)",
      },
    });
    assert.equal(res.patched, "app/globals.css");
    const src = fs.readFileSync(path.join(app, "globals.css"), "utf8");
    assert.match(src, /--background: oklch\(1 0 0\);/);
    assert.match(src, /--primary: oklch\(0\.457 0\.24 277\.023\);/);
    assert.ok(!src.includes("old"));
  });

  it("snapshots and restores Theme Tokens", () => {
    const dir = tmpDir();
    const app = path.join(dir, "app");
    fs.mkdirSync(app);
    fs.writeFileSync(
      path.join(app, "globals.css"),
      `:root {\n  --background: oklch(1 0 0);\n  --primary: oklch(0.5 0.2 280);\n}\n`,
      "utf8",
    );
    const snap = snapshotShadcnThemeTokens(dir);
    assert.ok(snap?.light);
    assert.equal(snap!.light!.background, "oklch(1 0 0)");

    fs.writeFileSync(
      path.join(app, "globals.css"),
      `:root {\n  --background: wiped;\n}\n`,
      "utf8",
    );
    applyShadcnThemeTokens(dir, snap!);
    const src = fs.readFileSync(path.join(app, "globals.css"), "utf8");
    assert.match(src, /--background: oklch\(1 0 0\);/);
    assert.match(src, /--primary: oklch\(0\.5 0\.2 280\);/);
  });
});
