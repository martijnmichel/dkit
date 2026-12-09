#!/usr/bin/env node
/**
 * Pack recipe demos locally (Next standalone + sync site).
 *
 * Uses DKIT_ALLOW_LOCAL_PREMIUM so premium recipes (restaurant) resolve from
 * packages/registry-premium — no license key, nothing secret in the artifact.
 *
 *   pnpm demos:pack
 *   pnpm demos:pack --only blog,restaurant
 *
 * Output (gitignored):
 *   docker/demo/dist/<id>/runtime/  — Next standalone (compose bind-mount)
 *   docker/demo/dist/<id>/site/     — scaffold for `dkit create --continue`
 *   docker/demo/dist/<id>.tar.gz    — both, for rsync/scp
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DEMO_DIR = path.join(ROOT, "docker/demo");
const DIST = path.join(DEMO_DIR, "dist");
const WORK = path.join(DEMO_DIR, ".work");
const CLI = path.join(ROOT, "packages/cli/dist/bin.js");
const RECIPES_FILE = path.join(DEMO_DIR, "recipes.json");

const ALL = JSON.parse(fs.readFileSync(RECIPES_FILE, "utf8")).recipes.map(
  (r) => r.id,
);

function parseArgs(argv) {
  /** @type {string[]} */
  let only = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--only" || a.startsWith("--only=")) {
      const raw = a.startsWith("--only=")
        ? a.slice("--only=".length)
        : argv[++i];
      if (!raw?.trim()) {
        throw new Error("--only requires a comma-separated list (e.g. blog,restaurant)");
      }
      only = raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      continue;
    }
    if (a.startsWith("-")) {
      throw new Error(`Unknown flag: ${a} (supported: --only)`);
    }
    throw new Error(`Unexpected argument: ${a} (use --only blog,restaurant)`);
  }
  return only;
}

const selected = parseArgs(process.argv.slice(2));
const recipes = selected.length ? selected : ALL;

function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, {
    stdio: "inherit",
    env: { ...process.env, ...opts.env },
    cwd: opts.cwd ?? ROOT,
  });
  if (res.status !== 0) {
    throw new Error(`${cmd} ${args.join(" ")} exited ${res.status ?? "?"}`);
  }
}

function ensureCli() {
  if (!fs.existsSync(CLI)) {
    console.log("[demos:pack] building CLI…");
    run("pnpm", ["--filter", "@dkit/shared", "build"]);
    run("pnpm", ["--filter", "@dkit/schema", "build"]);
    run("pnpm", ["--filter", "@kurbo/dkit", "build"]);
  }
  if (!fs.existsSync(path.join(ROOT, "packages/registry-premium/package.json"))) {
    throw new Error(
      "packages/registry-premium missing — init the submodule for premium recipes",
    );
  }
}

function patchNextConfigStandalone(siteRoot) {
  const candidates = ["next.config.ts", "next.config.mjs", "next.config.js"];
  const file = candidates
    .map((n) => path.join(siteRoot, n))
    .find((p) => fs.existsSync(p));
  if (!file) throw new Error(`no next.config in ${siteRoot}`);
  let src = fs.readFileSync(file, "utf8");
  if (/\boutput\s*:/.test(src)) return;
  // create-next-app: `const nextConfig: NextConfig = {`
  const next = src.replace(
    /(const\s+nextConfig(?:\s*:\s*[^=]+)?\s*=\s*\{)/,
    '$1\n  output: "standalone",',
  );
  if (next === src) {
    throw new Error(`could not inject output: "standalone" into ${file}`);
  }
  fs.writeFileSync(file, next, "utf8");
}

function forceDynamic(siteRoot) {
  const layout = path.join(siteRoot, "app/layout.tsx");
  if (!fs.existsSync(layout)) return;
  let s = fs.readFileSync(layout, "utf8");
  if (!s.includes("force-dynamic")) {
    fs.writeFileSync(layout, `export const dynamic = 'force-dynamic';\n${s}`);
  }
}

function rmrf(p) {
  fs.rmSync(p, { recursive: true, force: true });
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  fs.cpSync(src, dest, { recursive: true });
}

/** Site tree for create --continue (no node_modules / .next). */
function copySyncSite(from, to) {
  rmrf(to);
  fs.mkdirSync(to, { recursive: true });
  for (const name of fs.readdirSync(from)) {
    if (
      name === "node_modules" ||
      name === ".next" ||
      name === ".git" ||
      name === "out"
    ) {
      continue;
    }
    fs.cpSync(path.join(from, name), path.join(to, name), { recursive: true });
  }
}

function assembleStandalone(siteRoot, runtimeOut) {
  const standalone = path.join(siteRoot, ".next/standalone");
  if (!fs.existsSync(standalone)) {
    throw new Error(
      `missing .next/standalone in ${siteRoot} — is output: "standalone" set?`,
    );
  }
  rmrf(runtimeOut);
  copyDir(standalone, runtimeOut);

  // Next puts the app under standalone/<pkg-name> or standalone/ when no name nesting.
  // create-next-app uses the folder name; our site lives at WORK/<id>/site → often "site".
  const nested = ["site", path.basename(siteRoot)]
    .map((n) => path.join(runtimeOut, n))
    .find((p) => fs.existsSync(path.join(p, "server.js")));
  const appRoot = nested ?? runtimeOut;
  if (!fs.existsSync(path.join(appRoot, "server.js"))) {
    // Flatten: find server.js
    const found = findFile(runtimeOut, "server.js");
    if (!found) throw new Error("standalone server.js not found");
    if (path.dirname(found) !== runtimeOut) {
      const tmp = `${runtimeOut}.flat`;
      rmrf(tmp);
      copyDir(path.dirname(found), tmp);
      rmrf(runtimeOut);
      fs.renameSync(tmp, runtimeOut);
    }
  }

  const staticSrc = path.join(siteRoot, ".next/static");
  const staticDest = path.join(runtimeOut, ".next/static");
  if (fs.existsSync(staticSrc)) {
    fs.mkdirSync(path.dirname(staticDest), { recursive: true });
    copyDir(staticSrc, staticDest);
  }
  const publicSrc = path.join(siteRoot, "public");
  if (fs.existsSync(publicSrc)) {
    copyDir(publicSrc, path.join(runtimeOut, "public"));
  }
}

function findFile(dir, name) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isFile() && ent.name === name) return p;
    if (ent.isDirectory()) {
      const hit = findFile(p, name);
      if (hit) return hit;
    }
  }
  return null;
}

function tarRecipe(id) {
  const dir = path.join(DIST, id);
  const tar = path.join(DIST, `${id}.tar.gz`);
  rmrf(tar);
  run("tar", ["-czf", tar, "-C", DIST, id]);
  return tar;
}

function packOne(id) {
  if (!ALL.includes(id)) {
    throw new Error(`Unknown recipe "${id}". Known: ${ALL.join(", ")}`);
  }
  console.log(`\n=== pack ${id} ===`);
  const workSite = path.join(WORK, id);
  rmrf(workSite);
  fs.mkdirSync(WORK, { recursive: true });

  run(process.execPath, [CLI, "create", id, workSite, "--yes", "--force"], {
    env: {
      CI: "1",
      DKIT_ALLOW_LOCAL_PREMIUM: "1",
      DKIT_MONOREPO_ROOT: ROOT,
    },
  });

  forceDynamic(workSite);
  patchNextConfigStandalone(workSite);

  run("pnpm", ["install"], { cwd: workSite });
  run("pnpm", ["exec", "next", "build"], {
    cwd: workSite,
    env: {
      NEXT_TELEMETRY_DISABLED: "1",
      DIRECTUS_URL: "http://127.0.0.1:8055",
      NEXT_PUBLIC_DIRECTUS_URL: "http://127.0.0.1:8055",
    },
  });

  const out = path.join(DIST, id);
  rmrf(out);
  fs.mkdirSync(out, { recursive: true });
  assembleStandalone(workSite, path.join(out, "runtime"));
  copySyncSite(workSite, path.join(out, "site"));
  const tar = tarRecipe(id);
  console.log(`[demos:pack] ${id} → ${out}`);
  console.log(`[demos:pack] ${id} → ${tar}`);
}

function main() {
  ensureCli();
  fs.mkdirSync(DIST, { recursive: true });
  for (const id of recipes) packOne(id);
  console.log(`\n[demos:pack] done (${recipes.join(", ")})`);
  console.log("Next: pnpm demos:push   # rsync dist + remote compose/sync");
}

main();
