import fs from "node:fs";
import path from "node:path";
import { getBundledRegistryRoot } from "./paths.js";

/** App-relative path for shared layout CSS */
export const DKIT_LAYOUT_REL = path.join("styles", "dkit", "layout.css");

const GLOBAL_CSS_CANDIDATES = [
  path.join("app", "globals.css"),
  path.join("app", "global.css"),
  path.join("src", "app", "globals.css"),
  path.join("src", "app", "global.css"),
] as const;

/**
 * Install shared page shell styles (idempotent overwrite of generated file).
 * Blocks use `.container` + `.dkit-shell--narrow`. Centering is not in this
 * file: minimal.css centers `.container`; shadcn projects opt in themselves.
 */
export function writeSharedLayout(
  projectRoot: string,
  overwrite = true,
): { written?: string; skipped?: string } {
  const dest = path.join(projectRoot, DKIT_LAYOUT_REL);
  if (fs.existsSync(dest) && !overwrite) {
    return { skipped: dest };
  }

  const src = path.join(getBundledRegistryRoot(), "shared", "layout.css");
  if (!fs.existsSync(src)) {
    throw new Error(`Shared layout stylesheet missing at ${src}`);
  }

  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  return { written: dest };
}

/** Relative `@import` from a globals CSS file to `styles/dkit/layout.css`. */
export function layoutImportFromGlobals(globalsRel: string): string {
  const fromDir = path.posix.dirname(globalsRel.replace(/\\/g, "/"));
  const target = DKIT_LAYOUT_REL.replace(/\\/g, "/");
  let rel = path.posix.relative(fromDir, target);
  if (!rel.startsWith(".")) rel = `./${rel}`;
  return `@import "${rel}";`;
}

/**
 * Ensure app globals CSS imports shared layout styles (once).
 * Returns the globals path when patched.
 *
 * Does **not** inject Tailwind `@utility container` — that stays example-only.
 */
export function ensureLayoutCssImport(
  projectRoot: string,
): { patched?: string; skipped?: string; missing?: true } {
  const globalsRel = GLOBAL_CSS_CANDIDATES.find((rel) =>
    fs.existsSync(path.join(projectRoot, rel)),
  );
  if (!globalsRel) return { missing: true };

  const abs = path.join(projectRoot, globalsRel);
  const raw = fs.readFileSync(abs, "utf8");
  if (
    raw.includes("styles/dkit/layout.css") ||
    raw.includes("dkit/layout.css")
  ) {
    return { skipped: globalsRel };
  }

  const importLine = layoutImportFromGlobals(globalsRel);
  const importBlock = raw.match(/^(?:\s*@import\b[^\n]*;\s*\n)+/);
  const next = importBlock
    ? raw.slice(0, importBlock[0].length) +
      `${importLine}\n` +
      raw.slice(importBlock[0].length)
    : `${importLine}\n${raw}`;
  fs.writeFileSync(abs, next, "utf8");
  return { patched: globalsRel };
}
