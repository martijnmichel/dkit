/**
 * Fingerprint of Directus schema/seed inputs for a recipe (not frontend UI).
 * Used so demos:push only runs create --continue when CMS inputs changed.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function hashFile(file) {
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return "";
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walkFiles(p, out);
    else if (ent.isFile()) out.push(p);
  }
  return out;
}

function moduleDirs(moduleId) {
  const candidates = [
    path.join(ROOT, "packages/registry/modules", moduleId),
    path.join(ROOT, "packages/registry-premium/modules", moduleId),
  ];
  return candidates.filter((d) => fs.existsSync(path.join(d, "module.json")));
}

function recipeDir(recipeId) {
  for (const d of [
    path.join(ROOT, "packages/registry/recipes", recipeId),
    path.join(ROOT, "packages/registry-premium/recipes", recipeId),
  ]) {
    if (fs.existsSync(path.join(d, "recipe.json"))) return d;
  }
  return null;
}

/** Paths that affect Directus schema/seed apply (not Next UI overlays). */
export function syncInputPaths(recipeId, siteDkitPath) {
  const paths = [];
  const rdir = recipeDir(recipeId);
  if (!rdir) throw new Error(`recipe "${recipeId}" not found in registry`);

  paths.push(path.join(rdir, "recipe.json"));
  for (const f of walkFiles(path.join(rdir, "seed"))) paths.push(f);

  let moduleIds = [];
  if (siteDkitPath && fs.existsSync(siteDkitPath)) {
    const cfg = JSON.parse(fs.readFileSync(siteDkitPath, "utf8"));
    paths.push(siteDkitPath);
    moduleIds = Object.keys(cfg.modules ?? {}).sort();
  } else {
    const manifest = JSON.parse(
      fs.readFileSync(path.join(rdir, "recipe.json"), "utf8"),
    );
    moduleIds = (manifest.modules ?? []).map((m) => m.id);
  }

  for (const mid of moduleIds) {
    for (const mdir of moduleDirs(mid)) {
      paths.push(path.join(mdir, "module.json"));
      for (const rel of [
        "schema",
        "access",
        "services/seed.json",
        "services/seed.multilocale.json",
        "services/flows.json",
      ]) {
        const p = path.join(mdir, rel);
        if (fs.existsSync(p) && fs.statSync(p).isDirectory()) {
          for (const f of walkFiles(p)) paths.push(f);
        } else if (fs.existsSync(p)) {
          paths.push(p);
        }
      }
    }
  }

  return [...new Set(paths)].sort();
}

export function computeSyncFingerprint(recipeId, siteDkitPath) {
  const h = crypto.createHash("sha256");
  h.update(`recipe:${recipeId}\n`);
  for (const file of syncInputPaths(recipeId, siteDkitPath)) {
    const rel = path.relative(ROOT, file);
    h.update(`${rel}:${hashFile(file)}\n`);
  }
  return h.digest("hex");
}

export function writeSyncFingerprint(distRecipeDir, recipeId) {
  const siteDkit = path.join(distRecipeDir, "site", "dkit.json");
  const fp = computeSyncFingerprint(recipeId, siteDkit);
  fs.writeFileSync(path.join(distRecipeDir, "sync.fingerprint"), `${fp}\n`);
  return fp;
}

