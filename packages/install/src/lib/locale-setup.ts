import fs from "node:fs";
import path from "node:path";
import { hasDependency, installDependency } from "./install-dep.js";
import {
  shouldEmitSetRequestLocale,
  usesNextRootParams,
} from "./next-intl-compat.js";

const NEXT_CONFIG_NAMES = [
  "next.config.ts",
  "next.config.mjs",
  "next.config.js",
  "next.config.cjs",
] as const;

const KEEP_AT_APP_ROOT = new Set([
  "layout.tsx",
  "layout.ts",
  "layout.jsx",
  "layout.js",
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

export type LocaleSetupResult = {
  installedPackage: boolean;
  scaffolded: boolean;
  notes: string[];
};

function resolveAppDir(projectRoot: string): string | null {
  for (const rel of ["app", "src/app"]) {
    const abs = path.join(projectRoot, rel);
    if (fs.existsSync(abs) && fs.statSync(abs).isDirectory()) return abs;
  }
  return null;
}

function readText(file: string): string | null {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return null;
  }
}

/** True when next-intl routing/plugin/middleware already looks wired. */
export function detectNextIntlSetup(projectRoot: string): boolean {
  const markers = [
    path.join(projectRoot, "i18n", "request.ts"),
    path.join(projectRoot, "i18n", "request.js"),
    path.join(projectRoot, "src", "i18n", "request.ts"),
  ];
  if (markers.some((f) => fs.existsSync(f))) return true;

  for (const name of ["middleware.ts", "middleware.js", "src/middleware.ts"]) {
    const raw = readText(path.join(projectRoot, name));
    if (raw?.includes("next-intl")) return true;
  }

  for (const name of NEXT_CONFIG_NAMES) {
    const raw = readText(path.join(projectRoot, name));
    if (raw?.includes("next-intl")) return true;
  }

  const app = resolveAppDir(projectRoot);
  if (app && fs.existsSync(path.join(app, "[locale]"))) return true;

  return false;
}

/**
 * Safe to scaffold a fresh next-intl layout:
 * App Router present, next-intl not already wired, middleware free or missing.
 */
export function canScaffoldNextIntl(projectRoot: string): boolean {
  if (detectNextIntlSetup(projectRoot)) return false;
  const app = resolveAppDir(projectRoot);
  if (!app) return false;

  for (const name of ["middleware.ts", "middleware.js", "src/middleware.ts"]) {
    const abs = path.join(projectRoot, name);
    if (!fs.existsSync(abs)) continue;
    const raw = readText(abs) ?? "";
    // Empty / placeholder middleware is fine; anything else is a conflict.
    if (raw.replace(/\s+/g, "").length > 0) return false;
  }

  return true;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function writeFile(abs: string, contents: string): void {
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, contents, "utf8");
}

function patchNextConfig(projectRoot: string, pluginArg: string): string | null {
  const configName = NEXT_CONFIG_NAMES.find((n) =>
    fs.existsSync(path.join(projectRoot, n)),
  );
  if (!configName) {
    writeFile(
      path.join(projectRoot, "next.config.ts"),
      `import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin(${JSON.stringify(pluginArg)});

const nextConfig: NextConfig = {};

export default withNextIntl(nextConfig);
`,
    );
    return "next.config.ts";
  }

  const abs = path.join(projectRoot, configName);
  let raw = fs.readFileSync(abs, "utf8");
  if (raw.includes("next-intl")) return null;

  const pluginLine = `const withNextIntl = createNextIntlPlugin(${JSON.stringify(pluginArg)});`;
  const importLine = `import createNextIntlPlugin from "next-intl/plugin";`;

  if (!raw.includes("createNextIntlPlugin")) {
    const lastImport = [...raw.matchAll(/^import .+$/gm)].pop();
    if (lastImport?.index != null) {
      const end = lastImport.index + lastImport[0].length;
      raw = `${raw.slice(0, end)}\n${importLine}\n\n${pluginLine}${raw.slice(end)}`;
    } else {
      raw = `${importLine}\n\n${pluginLine}\n\n${raw}`;
    }
  }

  if (!/export\s+default\s+withNextIntl\s*\(/.test(raw)) {
    raw = raw.replace(
      /export\s+default\s+([\s\S]+?);?\s*$/,
      (_m, expr: string) => {
        const trimmed = String(expr).trim().replace(/;$/, "");
        return `export default withNextIntl(${trimmed});\n`;
      },
    );
  }

  fs.writeFileSync(abs, raw, "utf8");
  return configName;
}

function moveAppRoutesUnderLocale(appDir: string): string[] {
  const localeDir = path.join(appDir, "[locale]");
  fs.mkdirSync(localeDir, { recursive: true });
  const moved: string[] = [];

  for (const name of fs.readdirSync(appDir)) {
    if (name === "[locale]") continue;
    if (KEEP_AT_APP_ROOT.has(name)) continue;
    const from = path.join(appDir, name);
    const to = path.join(localeDir, name);
    if (fs.existsSync(to)) continue;
    fs.renameSync(from, to);
    moved.push(name);
  }
  return moved;
}

function writeLocaleLayout(
  projectRoot: string,
  appDir: string,
  globalsImport: string | null,
): void {
  const file = path.join(appDir, "[locale]", "layout.tsx");
  if (fs.existsSync(file)) return;
  const cssImport = globalsImport
    ? `import "${globalsImport}";\n`
    : "";
  const emitSetLocale = shouldEmitSetRequestLocale(projectRoot, "next-intl");
  const intlServerImport = emitSetLocale
    ? `import { getMessages, setRequestLocale } from "next-intl/server";`
    : `import { getMessages } from "next-intl/server";`;
  const setLocaleLine = emitSetLocale
    ? `\n  setRequestLocale(locale);`
    : "";
  writeFile(
    file,
    `import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
${intlServerImport}
import { routing, type AppLocale } from "@/i18n/routing";
${cssImport}
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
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

  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider messages={messages}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
`,
  );
}

function replaceRootLayout(projectRoot: string, appDir: string): string[] {
  const notes: string[] = [];
  const candidates = ["layout.tsx", "layout.jsx", "layout.js"];
  const existing = candidates
    .map((n) => path.join(appDir, n))
    .find((f) => fs.existsSync(f));

  // Next ≥16.3: `[locale]/layout` must be the root layout for next/root-params.
  if (usesNextRootParams(projectRoot)) {
    if (existing) {
      fs.unlinkSync(existing);
      notes.push(
        "Removed app/layout.tsx so [locale]/layout is the root (next/root-params)",
      );
    }
    return notes;
  }

  const passthrough = `import type { ReactNode } from "react";

/** Root layout — locale chrome lives under \`[locale]\`. */
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
`;

  if (!existing) {
    writeFile(path.join(appDir, "layout.tsx"), passthrough);
    notes.push("Wrote passthrough app/layout.tsx");
    return notes;
  }

  fs.writeFileSync(existing, passthrough, "utf8");
  notes.push("Root app/layout.tsx is a passthrough — locale chrome lives under [locale]");
  return notes;
}

/** Write next-intl files + move App Router routes under `[locale]`. */
export function scaffoldNextIntl(
  projectRoot: string,
  opts: { defaultLocale: string; locales?: string[] },
): { files: string[]; notes: string[] } {
  const appDir = resolveAppDir(projectRoot);
  if (!appDir) {
    throw new Error("No app/ or src/app/ directory — cannot scaffold next-intl");
  }

  const locales = opts.locales?.length
    ? opts.locales
    : [opts.defaultLocale];
  const defaultLocale = opts.defaultLocale;
  if (!locales.includes(defaultLocale)) {
    locales.unshift(defaultLocale);
  }

  const files: string[] = [];
  const notes: string[] = [];
  const i18nDir = path.join(projectRoot, "i18n");
  const messagesDir = path.join(projectRoot, "messages");

  const routingFile = path.join(i18nDir, "routing.ts");
  writeFile(
    routingFile,
    `import { defineRouting } from "next-intl/routing";

/** Locales should match Directus \`languages.code\`. */
export const routing = defineRouting({
  locales: ${JSON.stringify(locales)},
  defaultLocale: ${JSON.stringify(defaultLocale)},
  localePrefix: "always",
});

export type AppLocale = (typeof routing.locales)[number];
`,
  );
  files.push(path.relative(projectRoot, routingFile));

  const requestFile = path.join(i18nDir, "request.ts");
  const requestSource = usesNextRootParams(projectRoot)
    ? `import * as rootParams from "next/root-params";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";

export default getRequestConfig(async ({ locale }) => {
  if (!locale) {
    const paramValue = await rootParams.locale();
    if (hasLocale(routing.locales, paramValue)) {
      locale = paramValue;
    } else {
      notFound();
    }
  }

  return {
    locale,
    messages: (await import(\`../messages/\${locale}.json\`)).default,
  };
});
`
    : `import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  let locale = await requestLocale;
  if (
    !locale ||
    !routing.locales.includes(locale as (typeof routing.locales)[number])
  ) {
    locale = routing.defaultLocale;
  }

  return {
    locale,
    messages: (await import(\`../messages/\${locale}.json\`)).default,
  };
});
`;
  writeFile(requestFile, requestSource);
  files.push(path.relative(projectRoot, requestFile));

  const navigationFile = path.join(i18nDir, "navigation.ts");
  writeFile(
    navigationFile,
    `import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

export const { Link, redirect, usePathname, useRouter, getPathname } =
  createNavigation(routing);
`,
  );
  files.push(path.relative(projectRoot, navigationFile));

  for (const locale of locales) {
    const msgFile = path.join(messagesDir, `${locale}.json`);
    if (!fs.existsSync(msgFile)) {
      writeFile(
        msgFile,
        `${JSON.stringify({ Dkit: { ready: true } }, null, 2)}\n`,
      );
      files.push(path.relative(projectRoot, msgFile));
    }
  }

  const localeAlt = locales.map(escapeRegExp).join("|");
  const middlewareFile = path.join(projectRoot, "middleware.ts");
  if (!fs.existsSync(middlewareFile)) {
    writeFile(
      middlewareFile,
      `import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  matcher: ["/", "/(${localeAlt})/:path*", "/((?!_next|_vercel|.*\\\\..*).*)"],
};
`,
    );
    files.push("middleware.ts");
  }

  const pluginArg = "./i18n/request.ts";
  const patched = patchNextConfig(projectRoot, pluginArg);
  if (patched) {
    files.push(patched);
    notes.push(`Wrapped ${patched} with next-intl plugin`);
  }

  const moved = moveAppRoutesUnderLocale(appDir);
  if (moved.length) {
    notes.push(`Moved into app/[locale]: ${moved.join(", ")}`);
  }

  const globalsImport = fs.existsSync(path.join(appDir, "globals.css"))
    ? "../globals.css"
    : fs.existsSync(path.join(appDir, "global.css"))
      ? "../global.css"
      : null;

  writeLocaleLayout(projectRoot, appDir, globalsImport);
  files.push(
    path.relative(projectRoot, path.join(appDir, "[locale]", "layout.tsx")),
  );

  notes.push(...replaceRootLayout(projectRoot, appDir));

  return { files, notes };
}

/** Install locale package; optionally scaffold next-intl App Router wiring. */
export function ensureLocaleRuntime(
  projectRoot: string,
  opts: {
    adapter: "next-intl" | "i18next" | "custom" | "none";
    defaultLocale: string;
    /** Content locales for next-intl routing scaffold (defaultLocale first). */
    locales?: string[];
    scaffold: boolean;
  },
): LocaleSetupResult {
  const notes: string[] = [];
  let installedPackage = false;
  let scaffolded = false;

  if (opts.adapter === "next-intl") {
    const inst = installDependency(projectRoot, "next-intl");
    if (!inst.skipped) {
      installedPackage = inst.ok;
      if (!inst.ok) {
        notes.push(
          `Failed to install next-intl (${inst.command}). Run it manually.`,
        );
        return { installedPackage: false, scaffolded: false, notes };
      }
      notes.push(`Installed next-intl`);
    } else if (!hasDependency(projectRoot, "next-intl")) {
      notes.push("next-intl missing from package.json — install failed earlier?");
    } else {
      notes.push("next-intl already in package.json");
    }

    if (detectNextIntlSetup(projectRoot)) {
      notes.push("next-intl already set up — skipped scaffolding");
      return { installedPackage, scaffolded: false, notes };
    }

    if (opts.scaffold && canScaffoldNextIntl(projectRoot)) {
      const result = scaffoldNextIntl(projectRoot, {
        defaultLocale: opts.defaultLocale,
        locales: opts.locales,
      });
      scaffolded = true;
      notes.push(`Scaffolded next-intl (${result.files.length} files)`);
      notes.push(...result.notes);
    } else if (opts.scaffold && !canScaffoldNextIntl(projectRoot)) {
      notes.push(
        "Could not auto-scaffold next-intl (existing middleware or no App Router). Package installed — wire i18n/middleware yourself.",
      );
    } else {
      notes.push(
        "Skipped next-intl routing scaffold — add middleware + app/[locale] when ready.",
      );
    }
  } else if (opts.adapter === "i18next") {
    const inst = installDependency(projectRoot, "i18next");
    if (!inst.skipped) {
      installedPackage = inst.ok;
      if (inst.ok) notes.push("Installed i18next");
      else notes.push(`Failed to install i18next (${inst.command})`);
    } else {
      notes.push("i18next already in package.json");
    }
    notes.push(
      "i18next adapter is a stub in lib/dkit/locale.ts — wire your request locale there.",
    );
  }

  return { installedPackage, scaffolded, notes };
}
