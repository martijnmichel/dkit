#!/usr/bin/env node
/**
 * Pack recipe demo scaffolds here (no Next build).
 * Remote host builds + deploys via `pnpm demos:push`.
 *
 *   pnpm demos:pack
 *   pnpm demos:pack --only blog,restaurant
 *
 * Output (gitignored): docker/demo/dist/<id>/site/
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { writeSyncFingerprint } from "./sync-fingerprint.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DEMO_DIR = path.join(ROOT, "docker/demo");
const DIST = path.join(DEMO_DIR, "dist");
/** Outside pnpm-workspace so create/install are not hoisted into the monorepo */
const WORK = path.join(os.tmpdir(), "dkit-demo-pack");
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
    if (a === "--") continue;
    if (a === "--only" || a.startsWith("--only=")) {
      const raw = a.startsWith("--only=")
        ? a.slice("--only=".length)
        : argv[++i];
      if (!raw?.trim()) {
        throw new Error(
          "--only requires a comma-separated list (e.g. blog,restaurant)",
        );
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

function packOne(id) {
  if (!ALL.includes(id)) {
    throw new Error(`Unknown recipe "${id}". Known: ${ALL.join(", ")}`);
  }
  const t0 = Date.now();
  console.log(`\n=== pack ${id} ===`);
  const workSite = path.join(WORK, id);
  rmrf(workSite);
  fs.mkdirSync(WORK, { recursive: true });

  run(
    process.execPath,
    [CLI, "--no-telemetry", "create", id, workSite, "--yes", "--force"],
    {
      env: {
        CI: "1",
        DKIT_TELEMETRY: "0",
        DKIT_ALLOW_LOCAL_PREMIUM: "1",
        DKIT_MONOREPO_ROOT: ROOT,
      },
    },
  );

  forceDynamic(workSite);
  patchNextConfigStandalone(workSite);

  const out = path.join(DIST, id);
  rmrf(out);
  fs.mkdirSync(out, { recursive: true });
  copySyncSite(workSite, path.join(out, "site"));

  // Schema/seed fingerprint — demos:push only syncs Directus when this changes.
  const fp = writeSyncFingerprint(out, id);
  console.log(
    `[demos:pack] ${id} → ${out}/site (${((Date.now() - t0) / 1000).toFixed(1)}s) sync=${fp.slice(0, 12)}…`,
  );
}

function main() {
  ensureCli();
  fs.mkdirSync(DIST, { recursive: true });
  for (const id of recipes) packOne(id);
  console.log(`\n[demos:pack] done (${recipes.join(", ")})`);
  const pushOnly = selected.length
    ? ` --only ${selected.join(",")}`
    : "";
  console.log(
    `Next: pnpm demos:push${pushOnly}  # build + compose; Directus sync only if schema/seed changed`,
  );
}

main();
