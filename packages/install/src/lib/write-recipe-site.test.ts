import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import {
  adaptNextLinkImports,
  writeRecipeSite,
} from "./write-recipe-site.js";

function tmpDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "dkit-recipe-site-"));
}

function seedRecipe(root: string): string {
  const recipeDir = path.join(root, "recipe");
  const app = path.join(recipeDir, "site/next/shadcn/app");
  fs.mkdirSync(app, { recursive: true });
  fs.writeFileSync(
    path.join(app, "layout.tsx"),
    `export default function L({ children }: { children: React.ReactNode }) {
  return (
    <html>
      <body>{children}</body>
    </html>
  );
}
`,
  );
  fs.writeFileSync(
    path.join(app, "globals.css"),
    `:root { --primary: #0F766E; }\n`,
  );
  fs.writeFileSync(
    path.join(app, "page.tsx"),
    `import Link from "next/link";
export default function Page() {
  return (
    <main>
      <Link href="/blog">Blog</Link>
      <a href="/contact">Contact</a>
    </main>
  );
}
`,
  );
  fs.writeFileSync(path.join(app, "robots.ts"), `export default function robots() { return {}; }\n`);
  fs.mkdirSync(path.join(recipeDir, "site/next/shadcn/lib"), { recursive: true });
  fs.writeFileSync(
    path.join(recipeDir, "site/next/shadcn/lib/seo.ts"),
    `export async function buildJsonLd() { return {}; }\n`,
  );
  fs.mkdirSync(path.join(recipeDir, "site/next/shadcn/components"), {
    recursive: true,
  });
  fs.writeFileSync(
    path.join(recipeDir, "site/next/shadcn/components/site-shell.tsx"),
    `import type { ReactNode } from "react";
import { NavHeader } from "@/components/dkit/navigation/nav-header";
import { LocaleSwitcher } from "@/components/dkit/locale-switcher";

export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <header>
      <NavHeader />
      <LocaleSwitcher />
      {children}
    </header>
  );
}
`,
  );
  return recipeDir;
}

describe("adaptNextLinkImports", () => {
  it("rewrites next/link and root-absolute anchors", () => {
    const out = adaptNextLinkImports(
      `import Link from "next/link";\n<a href="/blog">All</a>\n`,
    );
    assert.match(out, /@\/i18n\/navigation/);
    assert.match(out, /<Link href="\/blog">All<\/Link>/);
    assert.doesNotMatch(out, /<a href=/);
  });
});

describe("writeRecipeSite", () => {
  it("writes app/page when no locale folder", () => {
    const root = tmpDir();
    const recipeDir = seedRecipe(root);
    const project = path.join(root, "app-project");
    fs.mkdirSync(path.join(project, "app"), { recursive: true });

    const result = writeRecipeSite(project, recipeDir, { force: true });
    assert.ok(fs.existsSync(path.join(project, "app/page.tsx")));
    assert.ok(fs.existsSync(path.join(project, "app/layout.tsx")));
    assert.ok(result.written.includes("app/page.tsx"));
  });

  it("rewrites leftover Button asChild to Base UI render", () => {
    const root = tmpDir();
    const recipeDir = seedRecipe(root);
    fs.writeFileSync(
      path.join(recipeDir, "site/next/shadcn/app/page.tsx"),
      `import Link from "next/link";
import { Button } from "@/components/ui/button";
export default function Page() {
  return (
    <Button asChild size="lg">
      <Link href="/blog">Read</Link>
    </Button>
  );
}
`,
    );
    const project = path.join(root, "app-project");
    fs.mkdirSync(path.join(project, "app"), { recursive: true });

    writeRecipeSite(project, recipeDir, { force: true });
    const page = fs.readFileSync(path.join(project, "app/page.tsx"), "utf8");
    assert.doesNotMatch(page, /\basChild\b/);
    assert.match(page, /render=\{/);
    assert.match(page, /nativeButton=\{false\}/);
  });

  it("routes pages into [locale] and keeps root passthrough on older Next", () => {
    const root = tmpDir();
    const recipeDir = seedRecipe(root);
    const project = path.join(root, "app-project");
    fs.mkdirSync(path.join(project, "app/[locale]"), { recursive: true });
    fs.writeFileSync(
      path.join(project, "package.json"),
      JSON.stringify({ dependencies: { next: "15.1.0" } }),
    );
    fs.writeFileSync(
      path.join(project, "app/[locale]/page.tsx"),
      `export default function Old() { return null }\n`,
    );
    fs.writeFileSync(
      path.join(project, "app/page.tsx"),
      `export default function Stale() { return null }\n`,
    );

    writeRecipeSite(project, recipeDir, {
      force: true,
      localeFolder: "[locale]",
    });

    assert.ok(!fs.existsSync(path.join(project, "app/page.tsx")));
    assert.ok(fs.existsSync(path.join(project, "app/[locale]/page.tsx")));
    assert.ok(fs.existsSync(path.join(project, "app/[locale]/layout.tsx")));
    assert.ok(fs.existsSync(path.join(project, "app/robots.ts")));

    const rootLayout = fs.readFileSync(
      path.join(project, "app/layout.tsx"),
      "utf8",
    );
    assert.match(rootLayout, /return children/);
    assert.doesNotMatch(rootLayout, /<html/);

    const localeLayout = fs.readFileSync(
      path.join(project, "app/[locale]/layout.tsx"),
      "utf8",
    );
    assert.match(localeLayout, /NextIntlClientProvider/);
    assert.match(localeLayout, /setRequestLocale/);
    assert.doesNotMatch(localeLayout, /style=\{/);
    assert.ok(fs.existsSync(path.join(project, "app/globals.css")));
    assert.match(
      fs.readFileSync(path.join(project, "app/globals.css"), "utf8"),
      /--primary:\s*#0F766E/,
    );

    const page = fs.readFileSync(
      path.join(project, "app/[locale]/page.tsx"),
      "utf8",
    );
    assert.match(page, /@\/i18n\/navigation/);

    const shell = fs.readFileSync(
      path.join(project, "components/site-shell.tsx"),
      "utf8",
    );
    assert.match(
      shell,
      /import \{ LocaleSwitcher \} from "@\/components\/dkit\/locale-switcher";/,
    );
    assert.match(shell, /<LocaleSwitcher \/>/);
  });

  it("strips LocaleSwitcher without localeFolder", () => {
    const root = tmpDir();
    const recipeDir = seedRecipe(root);
    const project = path.join(root, "app-project");
    fs.mkdirSync(path.join(project, "app"), { recursive: true });

    writeRecipeSite(project, recipeDir, { force: true });
    const shell = fs.readFileSync(
      path.join(project, "components/site-shell.tsx"),
      "utf8",
    );
    assert.doesNotMatch(shell, /LocaleSwitcher/);
    assert.match(shell, /NavHeader/);
  });

  it("makes [locale]/layout the root on Next ≥16.3 for root-params", () => {
    const root = tmpDir();
    const recipeDir = seedRecipe(root);
    const project = path.join(root, "app-project");
    fs.mkdirSync(path.join(project, "app"), { recursive: true });
    fs.writeFileSync(
      path.join(project, "package.json"),
      JSON.stringify({ dependencies: { next: "16.5.1" } }),
    );
    fs.writeFileSync(
      path.join(project, "app/layout.tsx"),
      `export default function Root({ children }: { children: React.ReactNode }) {
  return children;
}
`,
    );

    writeRecipeSite(project, recipeDir, {
      force: true,
      localeFolder: "[locale]",
    });

    assert.ok(!fs.existsSync(path.join(project, "app/layout.tsx")));
    assert.ok(fs.existsSync(path.join(project, "app/[locale]/layout.tsx")));
    const localeLayout = fs.readFileSync(
      path.join(project, "app/[locale]/layout.tsx"),
      "utf8",
    );
    assert.doesNotMatch(localeLayout, /setRequestLocale/);
    assert.match(localeLayout, /<html/);
  });
});
