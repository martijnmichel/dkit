import fs from "node:fs";
import path from "node:path";

export type WriteRecipeSiteResult = {
  written: string[];
  skipped: string[];
};

function copyDir(
  from: string,
  to: string,
  force: boolean,
  relBase: string,
  out: WriteRecipeSiteResult,
): void {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    const rel = path.join(relBase, entry.name).replace(/\\/g, "/");
    if (entry.isDirectory()) {
      copyDir(src, dest, force, rel, out);
      continue;
    }
    if (fs.existsSync(dest) && !force) {
      out.skipped.push(rel);
      continue;
    }
    fs.copyFileSync(src, dest);
    out.written.push(rel);
  }
}

/**
 * Copy recipe `site/next/shadcn` into the project App Router + components/lib.
 * Force=true overwrites CNA placeholders (layout/page) — expected on create.
 */
export function writeRecipeSite(
  projectRoot: string,
  recipeDir: string,
  opts: { force?: boolean; siteRel?: string } = {},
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
    copyDir(appFrom, path.join(projectRoot, "app"), force, "app", out);
  }
  if (fs.existsSync(componentsFrom)) {
    copyDir(
      componentsFrom,
      path.join(projectRoot, "components"),
      force,
      "components",
      out,
    );
  }
  if (fs.existsSync(libFrom)) {
    copyDir(libFrom, path.join(projectRoot, "lib"), force, "lib", out);
  }

  return out;
}
