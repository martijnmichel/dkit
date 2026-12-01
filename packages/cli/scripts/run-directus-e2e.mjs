#!/usr/bin/env node
/**
 * Reset local Directus Docker, bootstrap static tokens, run e2e against 12 and/or 11.
 *
 * Usage:
 *   pnpm test:e2e:directus
 *   DKIT_E2E_DIRECTUS_VERSIONS=12 pnpm test:e2e:directus
 *   DKIT_E2E_DIRECTUS_VERSIONS=11 pnpm test:e2e:directus
 *   DKIT_E2E_SKIP_RESET=1 pnpm test:e2e:directus
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import {
  DIRECTUS_E2E_TARGETS,
  parseDirectusE2EVersions,
} from "../test/helpers/directus-harness.ts";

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

const majors = parseDirectusE2EVersions();
const skipReset = process.env.DKIT_E2E_SKIP_RESET === "1";
const needsV11 = majors.includes(11);

const upArgs = ["compose", "-f", compose];
if (needsV11) upArgs.push("--profile", "v11");
upArgs.push("up", "-d");

if (!skipReset) {
  console.log(
    `→ Resetting Directus (versions: ${majors.join(", ")})…`,
  );
  run("docker", ["compose", "-f", compose, "down", "-v"], { cwd: repoRoot });
  run("docker", upArgs, { cwd: repoRoot });
} else {
  console.log(
    `→ Skipping volume wipe; ensuring compose is up (versions: ${majors.join(", ")})…`,
  );
  run("docker", upArgs, { cwd: repoRoot });
}

for (const major of majors) {
  const target = DIRECTUS_E2E_TARGETS[major];
  console.log(`\n══ Directus ${major} @ ${target.url} ══`);

  console.log("→ Bootstrapping static admin token…");
  run(
    process.execPath,
    ["--import", tsxLoader, path.join(here, "bootstrap-directus-e2e-token.mjs")],
    {
      env: {
        ...process.env,
        DIRECTUS_URL: target.url,
        DIRECTUS_TOKEN: process.env.DIRECTUS_TOKEN || "dkit-e2e-static-token",
      },
    },
  );

  console.log(`→ Running Directus ${major} e2e tests…`);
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
        DKIT_E2E_DIRECTUS_MAJOR: String(major),
        DIRECTUS_URL: target.url,
        DIRECTUS_TOKEN: process.env.DIRECTUS_TOKEN || "dkit-e2e-static-token",
        DKIT_ALLOW_LOCAL_PREMIUM:
          process.env.DKIT_ALLOW_LOCAL_PREMIUM || "1",
        CI: "1",
        FORCE_COLOR: "0",
      },
    },
  );

  console.log(`✓ Directus ${major} e2e passed`);
}

console.log(`\n✓ Directus e2e passed (${majors.join(", ")})`);
