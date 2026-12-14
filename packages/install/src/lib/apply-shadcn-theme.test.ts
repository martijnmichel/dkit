import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, it } from "node:test";
import {
  applyShadcnThemeTokens,
  resolveShadcnInitUrl,
  restoreLayoutFonts,
  snapshotLayoutFonts,
  snapshotShadcnThemeTokens,
  stripRecipeFontDisplayOverride,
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

describe("snapshotLayoutFonts / restoreLayoutFonts", () => {
  it("restores next/font into a font-agnostic recipe layout", () => {
    const dir = tmpDir();
    const app = path.join(dir, "app");
    fs.mkdirSync(app);

    fs.writeFileSync(
      path.join(app, "layout.tsx"),
      `import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";

const spaceGroteskHeading = Space_Grotesk({subsets:['latin'],variable:'--font-heading'});
const inter = Inter({subsets:['latin'],variable:'--font-sans'});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html className={cn("font-sans", inter.variable, spaceGroteskHeading.variable)}>
      <body>{children}</body>
    </html>
  );
}
`,
      "utf8",
    );
    const snap = snapshotLayoutFonts(dir);
    assert.ok(snap);
    assert.equal(snap!.names.length, 2);

    fs.writeFileSync(
      path.join(app, "layout.tsx"),
      `import "./globals.css";
import { cn } from "@/lib/utils";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={cn("font-sans")}>
      <body>{children}</body>
    </html>
  );
}
`,
      "utf8",
    );

    const res = restoreLayoutFonts(dir, snap!);
    assert.equal(res.patched, "app/layout.tsx");
    const src = fs.readFileSync(path.join(app, "layout.tsx"), "utf8");
    assert.match(src, /next\/font\/google/);
    assert.match(src, /Inter/);
    assert.match(src, /Space_Grotesk/);
    assert.match(src, /inter\.variable/);
    assert.match(src, /spaceGroteskHeading\.variable/);
    assert.ok(!src.includes("Fraunces"));
  });
});

describe("stripRecipeFontDisplayOverride", () => {
  it("removes Fraunces --font-display so preset heading wins", () => {
    const dir = tmpDir();
    const app = path.join(dir, "app");
    fs.mkdirSync(app);
    fs.writeFileSync(
      path.join(app, "layout.tsx"),
      `import { Fraunces, Geist, Inter, Space_Grotesk } from "next/font/google";
import { cn } from "@/lib/utils";

const spaceGroteskHeading = Space_Grotesk({subsets:['latin'],variable:'--font-heading'});

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
});

const inter = Inter({subsets:['latin'],variable:'--font-sans'});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html className={cn(display.variable, "font-sans", inter.variable, spaceGroteskHeading.variable)}>
      <body>{children}</body>
    </html>
  );
}
`,
      "utf8",
    );
    const res = stripRecipeFontDisplayOverride(dir);
    assert.equal(res.patched, "app/layout.tsx");
    const src = fs.readFileSync(path.join(app, "layout.tsx"), "utf8");
    assert.ok(!src.includes("Fraunces"));
    assert.ok(!src.includes("--font-display"));
    assert.ok(!src.includes("display.variable"));
    assert.match(src, /Inter/);
    assert.match(src, /Space_Grotesk/);
  });
});
