#!/usr/bin/env node
/**
 * Reset local Directus Docker, bootstrap a static admin token, run Directus e2e tests.
 *
 * Usage (from repo root or packages/cli):
 *   pnpm test:e2e:directus
 *   DKIT_LICENSE_KEY=… pnpm test:e2e:directus   # also exercise page-builder via API if needed
 *
 * Skip wipe: DKIT_E2E_SKIP_RESET=1 pnpm test:e2e:directus
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const here = path.dirname(fileURLToPath(import.meta.url));
const cliRoot = path.resolve(here, "..");
const repoRoot = path.resolve(cliRoot, "../..");
const compose = path.join(repoRoot, "docker/directus/compose.yaml");
const tsxLoader = pathToFileURL(
  createRequire(path.join(cliRoot, "package.json")).resolve("tsx"),
).href;

function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, {
    stdio: "inherit",
    encoding: "utf8",
    ...opts,
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

const skipReset = process.env.DKIT_E2E_SKIP_RESET === "1";

if (!skipReset) {
  console.log("→ Resetting Directus (docker compose down -v && up -d)…");
  run("docker", ["compose", "-f", compose, "down", "-v"], { cwd: repoRoot });
  run("docker", ["compose", "-f", compose, "up", "-d"], { cwd: repoRoot });
} else {
  console.log("→ Skipping Directus reset (DKIT_E2E_SKIP_RESET=1)");
}

console.log("→ Bootstrapping static admin token…");
run(process.execPath, [
  "--import",
  tsxLoader,
  path.join(here, "bootstrap-directus-e2e-token.mjs"),
]);

console.log("→ Running Directus e2e tests…");
run(
  process.execPath,
  [
    "--import",
    tsxLoader,
    "--test",
    path.join(cliRoot, "src/lib/write-files.directus.test.ts"),
  ],
  {
    cwd: cliRoot,
    env: {
      ...process.env,
      DKIT_E2E_DIRECTUS: "1",
      DIRECTUS_URL: process.env.DIRECTUS_URL || "http://localhost:8010",
      DIRECTUS_TOKEN: process.env.DIRECTUS_TOKEN || "dkit-e2e-static-token",
      // Prefer monorepo submodule over registry API when present.
      DKIT_ALLOW_LOCAL_PREMIUM:
        process.env.DKIT_ALLOW_LOCAL_PREMIUM || "1",
      CI: "1",
      FORCE_COLOR: "0",
    },
  },
);

console.log("✓ Directus e2e passed");
