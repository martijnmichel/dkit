#!/usr/bin/env node
/**
 * Mount packed demo sites into apps/www/preview for morphable create/docs previews.
 * Strips components/ui → @/preview/ui proxies; scopes tokens to recipe root.
 *
 *   pnpm demos:pack && pnpm preview:sync-recipes
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "docker/demo/dist");
const RECIPES_JSON = path.join(ROOT, "docker/demo/recipes.json");
const PREVIEW = path.join(APP, "preview");
const MOUNTS = path.join(PREVIEW, "mounts");
const RECIPES = path.join(PREVIEW, "recipes");

const SKIP_TOP = new Set([
  "node_modules",
  ".next",
  ".git",
  "pnpm-lock.yaml",
  "package.json",
  "components.json",
  "README.md",
  "AGENTS.md",
  "eslint.config.mjs",
  "next.config.ts",
  "next.config.js",
  "next.config.mjs",
  "tsconfig.json",
  "next-env.d.ts",
  "app",
]);

function rmrf(p) {
  fs.rmSync(p, { recursive: true, force: true });
}

function loadRecipeMeta(id) {
  const data = JSON.parse(fs.readFileSync(RECIPES_JSON, "utf8"));
  return (data.recipes ?? []).find((r) => r.id === id) ?? null;
}

function rewriteImports(source, recipeId) {
  const mountPrefix = `@/preview/mounts/${recipeId}/`;
  return source.replace(
    /(from\s+|import\s*\()(["'])@\/([^"']+)\2/g,
    (match, intro, quote, spec) => {
      if (spec === "components/ui" || spec.startsWith("components/ui/")) {
        const rest = spec === "components/ui" ? "" : spec.slice("components/ui".length);
        return `${intro}${quote}@/preview/ui${rest}${quote}`;
      }
      if (spec.startsWith(`preview/mounts/${recipeId}/`)) return match;
      if (spec.startsWith("preview/")) return match;
      return `${intro}${quote}${mountPrefix}${spec}${quote}`;
    },
  );
}

/**
 * `buttonVariants` must be callable from RSC. `@/preview/ui/button` is
 * `"use client"` (Button + hooks), so split the cva helper to a server-safe path.
 */
function rewriteButtonVariantsImports(source) {
  return source.replace(
    /import\s*\{\s*([^}]+)\s*\}\s*from\s*["']@\/preview\/ui\/button["']\s*;/g,
    (_, names) => {
      const list = names.split(",").map((n) => n.trim()).filter(Boolean);
      const hasBv = list.includes("buttonVariants");
      const others = list.filter((n) => n !== "buttonVariants");
      const lines = [];
      if (others.length) {
        lines.push(`import { ${others.join(", ")} } from "@/preview/ui/button";`);
      }
      if (hasBv) {
        lines.push(`import { buttonVariants } from "@/preview/button-variants";`);
      }
      return lines.join("\n") || _;
    },
  );
}

function stripRootHtmlBody(src) {
  return src
    .replace(/<html([^>]*)>/, "<div data-dkit-recipe-root$1>")
    .replace(/<\/html>/, "</div>")
    .replace(/<body([^>]*)>/, "<div data-dkit-recipe-body$1>")
    .replace(/<\/body>/, "</div>");
}

/**
 * Preview morph owns --font-sans / --font-heading / --font-display via theme panel.
 * Drop next/font variable classes that otherwise pin Geist/Fraunces on the root.
 */
function stripNextFontFromLayout(src) {
  let out = src;
  out = out.replace(
    /^import\s+\{[^}]*\}\s+from\s+["']next\/font\/google["'];\s*\n/m,
    "",
  );
  out = out.replace(
    /^const\s+[A-Za-z_$][\w$]*\s*=\s*[A-Za-z_$][\w$]*\(\{[\s\S]*?variable:\s*["']--font-[^"']+["'][\s\S]*?\}\);\s*\n+/gm,
    "",
  );
  // className={cn(display.variable, sans.variable, "font-sans")} → className="font-sans"
  out = out.replace(
    /className=\{cn\(([^)]*)\)\}/g,
    (full, args) => {
      const cleaned = String(args)
        .replace(/\b[A-Za-z_$][\w$]*\.variable\b\s*,?\s*/g, "")
        .replace(/,\s*,/g, ",")
        .replace(/^\s*,\s*/, "")
        .replace(/,\s*$/, "")
        .trim();
      const onlyString = cleaned.match(/^["']([^"']*)["']$/);
      if (onlyString) return `className="${onlyString[1]}"`;
      if (!cleaned) return `className="font-sans"`;
      return `className={cn(${cleaned})}`;
    },
  );
  if (!/\bcn\(/.test(out)) {
    out = out.replace(
      /^import\s+\{\s*cn\s*\}\s+from\s+["'][^"']+["'];\s*\n/m,
      "",
    );
  }
  return out;
}

function patchDirectusUrls(src, recipeId) {
  const meta = loadRecipeMeta(recipeId);
  if (!meta?.cmsHost) return src;
  const publicUrl = `https://${meta.cmsHost}`;
  const marker = "/* dkit-www-preview-cms */";
  if (src.includes(marker)) return src;
  let out = src.replace(
    /function directusBaseUrl\(\)[\s\S]*?\n\}/,
    `function directusBaseUrl() {\n  return ${JSON.stringify(publicUrl)};\n}`,
  );
  out = out.replace(
    /function directusPublicUrl\(\)[\s\S]*?\n\}/,
    `function directusPublicUrl() {\n  return ${JSON.stringify(publicUrl)};\n}`,
  );
  return `${marker}\n${out}`;
}

function rewriteCssImports(content, recipeId) {
  const rel = `../../mounts/${recipeId}/styles/`;
  return content
    .replaceAll(`@import "../styles/`, `@import "${rel}`)
    .replaceAll(`@import '../styles/`, `@import '${rel}`);
}

/** Tokens + local CSS only — www app/globals.css owns Tailwind. */
function demoteRecipeGlobals(content, recipeId) {
  let out = rewriteCssImports(content, recipeId);

  out = out
    .replace(/@import\s+["']tailwindcss["']\s*;\s*/g, "")
    .replace(/@import\s+["']tw-animate-css["']\s*;\s*/g, "")
    .replace(/@import\s+["']shadcn\/tailwind\.css["']\s*;\s*/g, "")
    .replace(/@custom-variant\s+dark[^;]*;\s*/g, "");

  out = out.replace(/@theme\s+inline\s*\{[\s\S]*?\n\}\s*/g, "");
  out = out.replace(/@layer\s+base\s*\{[\s\S]*?\n\}\s*/g, "");

  // Don't leak recipe tokens onto www :root
  out = out.replace(/:root\s*\{/g, "[data-dkit-recipe-root] {");
  out = out.replace(/\.dark\s*\{/g, "[data-dkit-recipe-root].dark {");

  // Strip baked brand/token blocks — morph preview owns --primary / surfaces / fonts
  // via inline vars on the recipe root (packed #BE185D etc. must not win).
  out = out.replace(
    /\[data-dkit-recipe-root\](?:\.dark)?\s*\{[^}]*--(?:background|primary|chart-1)[^}]*\}\s*/g,
    "",
  );

  const shell = `
[data-dkit-recipe-root] {
  color-scheme: light;
  font-family: var(--font-sans), ui-sans-serif, system-ui, sans-serif;
  color: var(--foreground);
  background: var(--background);
}
[data-dkit-recipe-root] .dkit-font-display {
  font-family: var(--font-display, var(--font-heading)), ui-serif, Georgia, serif;
}
[data-dkit-recipe-root] .cn-font-heading,
[data-dkit-recipe-root] .font-heading {
  font-family: var(--font-heading), var(--font-sans), ui-sans-serif, system-ui, sans-serif;
}
[data-dkit-recipe-body] {
  min-height: 100%;
  background-color: var(--background);
  color: var(--foreground);
}
`.trim();

  return `${out.trim()}\n\n${shell}\n`;
}

function stripMetadataExports(src) {
  // Preview embeds don't own the document head
  let out = src
    .replace(/^export\s+const\s+metadata\s*=\s*[\s\S]*?;\s*$/m, "")
    .replace(
      /^export\s+async\s+function\s+generateMetadata[\s\S]*?\n\}\s*$/m,
      "",
    )
    .replace(/^export\s+const\s+dynamic\s*=\s*[^;]+;\s*$/m, "");
  if (!/\bgenerateMetadata\b|\bmetadata\b/.test(out)) {
    out = out.replace(/^import\s+type\s+\{\s*Metadata\s*\}\s+from\s+["']next["'];\s*$/m, "");
  }
  return out;
}

function rewriteDisplayFontClass(src) {
  // Arbitrary Tailwind font class is fragile under nested CSS — use a stable hook.
  return src.replaceAll(
    "font-[family-name:var(--font-display)]",
    "dkit-font-display",
  );
}

/**
 * Preview packs are Base UI (render), not Radix (asChild). Keep stock <Button>
 * from the style pack — no extra className overrides on the primitive.
 */
function rewriteStockButtons(src) {
  let out = src;

  // Drop prior PreviewButtonLink rewrites if re-syncing
  out = out.replace(
    /<PreviewButtonLink\s+href=("\/[^"]+")(\s+variant="outline")?(\s+size="lg")?\s*>\s*([^<]+?)\s*<\/PreviewButtonLink>/g,
    (_, href, variant, size, label) => {
      const v = variant ? ` variant="outline"` : "";
      const s = size ? ` size="lg"` : ` size="lg"`;
      return `<Button nativeButton={false} render={<Link href=${href} />}${v}${s}>${label.trim()}</Button>`;
    },
  );

  out = out.replace(
    /<Button\s+asChild\s+size="lg">\s*<Link\s+href=("\/[^"]+")>\s*([^<]+?)\s*<\/Link>\s*<\/Button>/g,
    `<Button nativeButton={false} render={<Link href=$1 />} size="lg">$2</Button>`,
  );
  out = out.replace(
    /<Button\s+asChild\s+variant="outline"\s+size="lg">\s*<Link\s+href=("\/[^"]+")>\s*([^<]+?)\s*<\/Link>\s*<\/Button>/g,
    `<Button nativeButton={false} render={<Link href=$1 />} variant="outline" size="lg">$2</Button>`,
  );
  out = out.replace(
    /<Button\s+asChild\s+variant="outline">\s*<Link\s+href=("\/[^"]+")>\s*([^<]+?)\s*<\/Link>\s*<\/Button>/g,
    `<Button nativeButton={false} render={<Link href=$1 />} variant="outline">$2</Button>`,
  );

  // Legacy hardcoded CTAs → stock Button (no className on the primitive)
  out = out.replace(
    /<Link\s+href=("\/[^"]+")\s*(?:\r?\n\s*)?className="([^"]*)"\s*>\s*([^<]+?)\s*<\/Link>/g,
    (full, href, className, label) => {
      if (!/\binline-flex\b/.test(className) || !/\bh-\d+\b/.test(className)) {
        return full;
      }
      const text = label.trim();
      if (/\bbg-primary\b/.test(className)) {
        return `<Button nativeButton={false} render={<Link href=${href} />} size="lg">${text}</Button>`;
      }
      if (/\bborder\b/.test(className)) {
        return `<Button nativeButton={false} render={<Link href=${href} />} variant="outline" size="lg">${text}</Button>`;
      }
      return full;
    },
  );

  out = out.replace(
    /^import\s+\{\s*PreviewButtonLink\s*\}\s+from\s+["']@\/preview\/button-link["'];\s*\n/m,
    "",
  );

  if (
    /nativeButton=\{false\}/.test(out) &&
    !/from\s+["']@\/preview\/ui\/button["']/.test(out) &&
    !/from\s+["']@\/components\/ui\/button["']/.test(out)
  ) {
    out = `import { Button } from "@/preview/ui/button";\n${out}`;
  }
  return out;
}

function transformContent(content, recipeId, kind, relPosix) {
  let out = rewriteImports(content, recipeId);
  if (kind === "mount" || kind === "recipe") {
    out = rewriteButtonVariantsImports(out);
  }
  if (kind === "recipe" || kind === "mount") {
    if (/\.(tsx|jsx|css)$/.test(relPosix) || relPosix.endsWith(".tsx")) {
      out = rewriteDisplayFontClass(out);
    }
  }
  if (kind === "recipe" && /\.(tsx|jsx)$/.test(relPosix)) {
    out = rewriteStockButtons(out);
  }
  if (kind === "recipe" && relPosix === "layout.tsx") {
    out = stripRootHtmlBody(out);
    out = stripNextFontFromLayout(out);
    out = stripMetadataExports(out);
  }
  if (kind === "recipe" && relPosix === "page.tsx") {
    out = stripMetadataExports(out);
  }
  if (kind === "recipe" && relPosix === "globals.css") {
    out = demoteRecipeGlobals(out, recipeId);
  }
  if (kind === "mount" && relPosix === "lib/dkit/client.ts") {
    out = patchDirectusUrls(out, recipeId);
  }
  return out;
}

function copyTree(from, to, recipeId, kind, rel = "") {
  fs.mkdirSync(to, { recursive: true });
  for (const name of fs.readdirSync(from)) {
    if (!rel && kind === "mount" && SKIP_TOP.has(name)) continue;
    if (!rel && kind === "mount" && name === "components") {
      const compFrom = path.join(from, "components");
      const compTo = path.join(to, "components");
      fs.mkdirSync(compTo, { recursive: true });
      for (const c of fs.readdirSync(compFrom)) {
        if (c === "ui") continue;
        const child = path.join(compFrom, c);
        const st = fs.statSync(child);
        if (st.isDirectory()) {
          copyTree(
            child,
            path.join(compTo, c),
            recipeId,
            kind,
            path.posix.join("components", c),
          );
        } else if (/\.(tsx|ts|jsx|js|css)$/.test(c)) {
          const raw = fs.readFileSync(child, "utf8");
          fs.writeFileSync(
            path.join(compTo, c),
            transformContent(
              raw,
              recipeId,
              kind,
              path.posix.join("components", c),
            ),
            "utf8",
          );
        } else {
          fs.copyFileSync(child, path.join(compTo, c));
        }
      }
      continue;
    }
    const srcPath = path.join(from, name);
    const destPath = path.join(to, name);
    const relPosix = path.posix.join(rel, name);
    const st = fs.statSync(srcPath);
    if (st.isDirectory()) {
      copyTree(srcPath, destPath, recipeId, kind, relPosix);
      continue;
    }
    if (/\.(tsx|ts|jsx|js|css|mjs|cjs)$/.test(name)) {
      const raw = fs.readFileSync(srcPath, "utf8");
      fs.writeFileSync(
        destPath,
        transformContent(raw, recipeId, kind, relPosix),
        "utf8",
      );
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function walkPages(dir, base = "") {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir)) {
    const abs = path.join(dir, name);
    const rel = path.posix.join(base, name);
    const st = fs.statSync(abs);
    if (st.isDirectory()) out.push(...walkPages(abs, rel));
    else if (name === "page.tsx" || name === "page.jsx") out.push(rel);
  }
  return out;
}

function pageFileToRoute(relPosix) {
  const normalized = relPosix.replace(/\\/g, "/").replace(/^\//, "");
  if (normalized === "page.tsx" || normalized === "page.jsx") {
    return { pattern: "/", importPath: "page" };
  }
  if (!/\/page\.tsx$|\/page\.jsx$/.test(normalized)) return null;
  const withoutPage = normalized.replace(/\/page\.tsx$|\/page\.jsx$/, "");
  const parts = withoutPage.split("/").filter(Boolean);
  const pattern =
    "/" +
    parts
      .map((p) =>
        p.startsWith("[") && p.endsWith("]") ? `:${p.slice(1, -1)}` : p,
      )
      .join("/");
  return {
    pattern: pattern === "/" ? "/" : pattern.replace(/\/$/, "") || "/",
    importPath: `${withoutPage}/page`,
  };
}

function writeLoaders(ids) {
  const recipeRoutes = {};
  for (const id of ids) {
    recipeRoutes[id] = walkPages(path.join(RECIPES, id))
      .map(pageFileToRoute)
      .filter(Boolean)
      .sort((a, b) => a.pattern.localeCompare(b.pattern));
  }

  const lines = [
    `/* auto-generated by preview-sync-recipes.mjs — do not edit */`,
    `import type { ComponentType, ReactNode } from "react";`,
    `import {`,
    `  matchPreviewPath,`,
    `  normalizePreviewPath,`,
    `  type PreviewRoutePattern,`,
    `} from "@/preview/match-route";`,
    ``,
    `export type RecipePreviewModule = {`,
    `  Page: ComponentType<{ params: Promise<Record<string, string>> }>;`,
    `  Layout: ComponentType<{ children: ReactNode }>;`,
    `  params: Record<string, string>;`,
    `  path: string;`,
    `};`,
    ``,
    `export const PREVIEW_RECIPE_IDS = ${JSON.stringify(ids)} as const;`,
    `export type PreviewRecipeId = (typeof PREVIEW_RECIPE_IDS)[number];`,
    ``,
    `const ROUTES: Record<string, PreviewRoutePattern[]> = ${JSON.stringify(recipeRoutes, null, 2)};`,
    ``,
    `// Recipe pages are a mix of static pages (no props) and Next.js slug pages`,
    `// that require \`params: Promise<{ slug: string }>\`. Preview always supplies`,
    `// \`params\`, so the loader asserts the shared Page contract.`,
    `async function importPage(`,
    `  recipeId: string,`,
    `  importPath: string,`,
    `): Promise<RecipePreviewModule["Page"] | null> {`,
    `  switch (\`\${recipeId}:\${importPath}\`) {`,
  ];

  for (const id of ids) {
    for (const r of recipeRoutes[id]) {
      lines.push(`    case ${JSON.stringify(`${id}:${r.importPath}`)}:`);
      lines.push(
        `      return (await import(${JSON.stringify(`@/preview/recipes/${id}/${r.importPath}`)})).default as RecipePreviewModule["Page"];`,
      );
    }
  }
  lines.push(`    default: return null;`, `  }`, `}`, ``);
  lines.push(
    `async function loadLayout(id: string): Promise<ComponentType<{ children: ReactNode }> | null> {`,
    `  switch (id) {`,
  );
  for (const id of ids) {
    lines.push(`    case ${JSON.stringify(id)}:`);
    lines.push(
      `      return (await import(${JSON.stringify(`@/preview/recipes/${id}/layout`)})).default;`,
    );
  }
  lines.push(
    `    default: return null;`,
    `  }`,
    `}`,
    ``,
    `export async function loadRecipePreview(`,
    `  id: string,`,
    `  pathname: string = "/",`,
    `): Promise<RecipePreviewModule | null> {`,
    `  const routes = ROUTES[id];`,
    `  if (!routes) return null;`,
    `  const path = normalizePreviewPath(pathname);`,
    `  const matched = matchPreviewPath(path, routes) ?? matchPreviewPath("/", routes);`,
    `  if (!matched) return null;`,
    `  const Page = await importPage(id, matched.importPath);`,
    `  const Layout = await loadLayout(id);`,
    `  if (!Page || !Layout) return null;`,
    `  return { Page, Layout, params: matched.params, path };`,
    `}`,
    ``,
    `export { normalizePreviewPath };`,
    ``,
  );
  fs.writeFileSync(path.join(PREVIEW, "load-recipe.ts"), lines.join("\n"));
}

function main() {
  if (!fs.existsSync(DIST)) {
    throw new Error(`Missing ${DIST} — run pnpm demos:pack first`);
  }
  rmrf(MOUNTS);
  rmrf(RECIPES);
  fs.mkdirSync(MOUNTS, { recursive: true });
  fs.mkdirSync(RECIPES, { recursive: true });

  const ids = fs
    .readdirSync(DIST)
    .filter((id) => fs.existsSync(path.join(DIST, id, "site", "app")))
    .sort();

  for (const id of ids) {
    const site = path.join(DIST, id, "site");
    console.log(`[preview:sync] ${id}`);
    copyTree(site, path.join(MOUNTS, id), id, "mount");
    copyTree(path.join(site, "app"), path.join(RECIPES, id), id, "recipe");
  }

  writeLoaders(ids);
  fs.writeFileSync(
    path.join(PREVIEW, "index.json"),
    JSON.stringify({ recipes: ids }, null, 2) + "\n",
  );
  console.log(`[preview:sync] done: ${ids.join(", ")}`);
}

main();
