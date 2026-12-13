import fs from "node:fs";
import path from "node:path";
import {
  shouldEmitSetRequestLocale,
  usesNextRootParams,
} from "./next-intl-compat.js";
import { adaptShadcnBlockSource } from "./shadcn.js";
import { stripLocaleSwitcherFromSiteShell } from "./write-shared-ui.js";

export type WriteRecipeSiteResult = {
  written: string[];
  skipped: string[];
};

/** App Router files that must stay at `app/` even with a locale segment. */
const APP_ROOT_FILES = new Set([
  "globals.css",
  "global.css",
  "favicon.ico",
  "icon.tsx",
  "icon.ts",
  "icon.js",
  "icon.jsx",
  "icon.ico",
  "apple-icon.tsx",
  "apple-icon.js",
  "opengraph-image.tsx",
  "opengraph-image.js",
  "twitter-image.tsx",
  "twitter-image.js",
  "robots.ts",
  "robots.js",
  "robots.txt",
  "sitemap.ts",
  "sitemap.js",
  "manifest.ts",
  "manifest.js",
  "manifest.json",
]);

const ROOT_PASSTHROUGH = `import type { ReactNode } from "react";

/** Root layout — locale chrome lives under the locale segment. */
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
`;

function writeFile(
  abs: string,
  contents: string,
  rel: string,
  force: boolean,
  out: WriteRecipeSiteResult,
): void {
  if (fs.existsSync(abs) && !force) {
    out.skipped.push(rel);
    return;
  }
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, contents, "utf8");
  out.written.push(rel);
}

function copyFile(
  src: string,
  dest: string,
  rel: string,
  force: boolean,
  out: WriteRecipeSiteResult,
  transform?: (raw: string) => string,
): void {
  if (fs.existsSync(dest) && !force) {
    out.skipped.push(rel);
    return;
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (transform) {
    fs.writeFileSync(dest, transform(fs.readFileSync(src, "utf8")), "utf8");
  } else {
    fs.copyFileSync(src, dest);
  }
  out.written.push(rel);
}

/**
 * Recipe sites are Base UI (`render` / `nativeButton`). Still rewrite any
 * leftover Radix `asChild` the same way blocks do for `base-*` styles.
 */
function recipeSiteTsxTransform(
  _projectRoot: string,
  prior?: (raw: string) => string,
): ((raw: string) => string) | undefined {
  const adaptBase = (raw: string) => adaptShadcnBlockSource(raw, "base");
  if (!prior) return adaptBase;
  return (raw) => adaptBase(prior(raw));
}

function copyDir(
  from: string,
  to: string,
  force: boolean,
  relBase: string,
  out: WriteRecipeSiteResult,
  projectRoot?: string,
): void {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    const rel = path.join(relBase, entry.name).replace(/\\/g, "/");
    if (entry.isDirectory()) {
      copyDir(src, dest, force, rel, out, projectRoot);
      continue;
    }
    const transform =
      projectRoot && /\.(tsx|jsx)$/.test(entry.name)
        ? recipeSiteTsxTransform(projectRoot)
        : undefined;
    copyFile(src, dest, rel, force, out, transform);
  }
}

/** Prefer next-intl Link when pages live under `[locale]`. */
export function adaptNextLinkImports(source: string): string {
  let out = source.replace(
    /import\s+Link\s+from\s+["']next\/link["']\s*;?/,
    `import { Link } from "@/i18n/navigation";`,
  );
  // Root-absolute anchors → locale-aware Link (same import).
  out = out.replace(
    /<a(\s+)href="(\/[^"]*)"([^>]*)>([\s\S]*?)<\/a>/g,
    `<Link$1href="$2"$3>$4</Link>`,
  );
  return out;
}

function localeLayoutSource(opts: {
  emitSetRequestLocale: boolean;
}): string {
  const intlServerImport = opts.emitSetRequestLocale
    ? `import { getMessages, setRequestLocale } from "next-intl/server";`
    : `import { getMessages } from "next-intl/server";`;
  const setLocaleLine = opts.emitSetRequestLocale
    ? `\n  setRequestLocale(locale);`
    : "";
  return `import type { ReactNode } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
${intlServerImport}
import { Fraunces, Geist } from "next/font/google";
import "../globals.css";
import { cn } from "@/lib/utils";
import { routing, type AppLocale } from "@/i18n/routing";
import { SiteShell } from "@/components/site-shell";
import { JsonLd } from "@/components/json-ld";
import { siteMetadata, buildJsonLd } from "@/lib/seo";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
});

const sans = Geist({ subsets: ["latin"], variable: "--font-sans" });

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return (await siteMetadata(\`/\${locale}\`)) as Metadata;
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!routing.locales.includes(locale as AppLocale)) {
    notFound();
  }
${setLocaleLine}
  const messages = await getMessages();
  const jsonLd = await buildJsonLd();

  return (
    <html lang={locale} className={cn(display.variable, sans.variable, "font-sans")}>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <NextIntlClientProvider messages={messages}>
          <JsonLd data={jsonLd} />
          <SiteShell>{children}</SiteShell>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
`;
}

function writeAppOverlay(
  appFrom: string,
  projectRoot: string,
  force: boolean,
  localeFolder: string | undefined,
  out: WriteRecipeSiteResult,
): void {
  const appRoot = path.join(projectRoot, "app");

  if (!localeFolder) {
    copyDir(appFrom, appRoot, force, "app", out, projectRoot);
    return;
  }

  const localeDir = path.join(appRoot, localeFolder);
  fs.mkdirSync(localeDir, { recursive: true });

  const emitSetRequestLocale = shouldEmitSetRequestLocale(
    projectRoot,
    "next-intl",
  );

  for (const entry of fs.readdirSync(appFrom, { withFileTypes: true })) {
    const src = path.join(appFrom, entry.name);
    if (entry.isDirectory()) {
      // Unexpected nested dirs under recipe app/ — copy into locale segment.
      copyDir(
        src,
        path.join(localeDir, entry.name),
        force,
        path.join("app", localeFolder, entry.name).replace(/\\/g, "/"),
        out,
        projectRoot,
      );
      continue;
    }

    if (entry.name === "layout.tsx" || entry.name === "layout.jsx") {
      continue;
    }

    if (APP_ROOT_FILES.has(entry.name)) {
      const rootTransform = /\.(tsx|jsx)$/.test(entry.name)
        ? recipeSiteTsxTransform(projectRoot)
        : undefined;
      copyFile(
        src,
        path.join(appRoot, entry.name),
        path.join("app", entry.name).replace(/\\/g, "/"),
        force,
        out,
        rootTransform,
      );
      continue;
    }

    const rel = path.join("app", localeFolder, entry.name).replace(/\\/g, "/");
    const dest = path.join(localeDir, entry.name);
    const linkAdapt =
      entry.name === "page.tsx" ||
      entry.name === "page.jsx" ||
      entry.name === "not-found.tsx" ||
      entry.name === "not-found.jsx"
        ? adaptNextLinkImports
        : undefined;
    const adapt = /\.(tsx|jsx)$/.test(entry.name)
      ? recipeSiteTsxTransform(projectRoot, linkAdapt)
      : linkAdapt;
    copyFile(src, dest, rel, force, out, adapt);
  }

  writeFile(
    path.join(localeDir, "layout.tsx"),
    localeLayoutSource({ emitSetRequestLocale }),
    path.join("app", localeFolder, "layout.tsx").replace(/\\/g, "/"),
    force,
    out,
  );

  // next/root-params only exports `[locale]` when that segment owns the root
  // layout. A passthrough app/layout.tsx above it leaves root-params empty.
  if (usesNextRootParams(projectRoot)) {
    for (const name of ["layout.tsx", "layout.jsx", "layout.js"]) {
      const abs = path.join(appRoot, name);
      if (!fs.existsSync(abs)) continue;
      fs.unlinkSync(abs);
      out.written.push(`removed app/${name} (root-params)`);
    }
  } else {
    writeFile(
      path.join(appRoot, "layout.tsx"),
      ROOT_PASSTHROUGH,
      "app/layout.tsx",
      force,
      out,
    );
  }

  // Drop a stale non-locale homepage if create-next-app / a prior overlay left one.
  for (const stale of ["page.tsx", "page.jsx", "page.js"]) {
    const abs = path.join(appRoot, stale);
    if (fs.existsSync(abs)) fs.unlinkSync(abs);
  }
}

/**
 * Copy recipe `site/next/shadcn` into the project App Router + components/lib.
 * Force=true overwrites CNA placeholders (layout/page) — expected on create.
 *
 * When `localeFolder` is set (e.g. `[locale]`), route pages/not-found/layout into
 * that segment. On Next ≥16.3, `[locale]/layout` is the root layout (no parent
 * `app/layout.tsx`) so `next/root-params` can export `locale`. Older Next keeps
 * a passthrough root layout + `setRequestLocale`.
 */
export function writeRecipeSite(
  projectRoot: string,
  recipeDir: string,
  opts: {
    force?: boolean;
    siteRel?: string;
    /** e.g. `[locale]` when multilocales + next-intl are enabled */
    localeFolder?: string;
  } = {},
): WriteRecipeSiteResult {
  const force = opts.force !== false;
  const siteRel = opts.siteRel ?? "site/next/shadcn";
  const siteRoot = path.join(recipeDir, siteRel);
  const out: WriteRecipeSiteResult = { written: [], skipped: [] };

  if (!fs.existsSync(siteRoot)) {
    throw new Error(`Recipe site overlay missing: ${siteRel}`);
  }

  const appFrom = path.join(siteRoot, "app");
  const componentsFrom = path.join(siteRoot, "components");
  const libFrom = path.join(siteRoot, "lib");

  if (fs.existsSync(appFrom)) {
    writeAppOverlay(appFrom, projectRoot, force, opts.localeFolder, out);
  }
  if (fs.existsSync(componentsFrom)) {
    copyDir(
      componentsFrom,
      path.join(projectRoot, "components"),
      force,
      "components",
      out,
      projectRoot,
    );
  }
  if (fs.existsSync(libFrom)) {
    copyDir(libFrom, path.join(projectRoot, "lib"), force, "lib", out);
  }

  // Recipes compose LocaleSwitcher in SiteShell. Strip when multilocales is off
  // so create does not import a missing shared file.
  if (!opts.localeFolder) {
    const shellRel = "components/site-shell.tsx";
    const shellAbs = path.join(projectRoot, shellRel);
    if (fs.existsSync(shellAbs)) {
      const prev = fs.readFileSync(shellAbs, "utf8");
      const next = stripLocaleSwitcherFromSiteShell(prev);
      if (next !== prev) {
        fs.writeFileSync(shellAbs, next, "utf8");
        if (!out.written.includes(shellRel)) {
          out.written.push(`${shellRel} (no locale-switcher)`);
        }
      }
    }
  }

  return out;
}
