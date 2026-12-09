#!/usr/bin/env node
/**
 * Rsync packed demos to production host and recreate + schema-sync.
 *
 * Env from deploy/.env.local (gitignored, not committed):
 *   DEPLOY_HOST, DEPLOY_USER
 *   DEPLOY_SSH_KEY optional path to key (else ssh agent)
 *   DKIT_REMOTE_ROOT default <app-root>
 *
 *   pnpm demos:pack && pnpm demos:push
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DIST = path.join(ROOT, "docker/demo/dist");
const DEPLOY_ENV_LOCAL = path.join(ROOT, "deploy/.env.local");

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (!m) continue;
    if (process.env[m[1]] !== undefined) continue;
    let v = m[2].trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    process.env[m[1]] = v;
  }
}

loadEnvFile(DEPLOY_ENV_LOCAL);

const host = process.env.DEPLOY_HOST;
const user = process.env.DEPLOY_USER;
const remoteRoot = process.env.DKIT_REMOTE_ROOT || "<app-root>";
let key = process.env.DEPLOY_SSH_KEY;
if (key?.startsWith("~/")) {
  key = path.join(os.homedir(), key.slice(2));
}

if (!host || !user) {
  console.error(
    "Missing DEPLOY_HOST / DEPLOY_USER — create deploy/.env.local (gitignored)",
  );
  process.exit(1);
}
if (!fs.existsSync(DIST) || !fs.readdirSync(DIST).length) {
  console.error("No docker/demo/dist — run pnpm demos:pack first");
  process.exit(1);
}

function run(cmd, args) {
  const res = spawnSync(cmd, args, { stdio: "inherit" });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

const sshBase = ["-o", "StrictHostKeyChecking=accept-new"];
if (key) sshBase.push("-i", key);

const remote = `${user}@${host}`;
const remoteDist = `${remoteRoot}/docker/demo/dist`;

console.log(`[demos:push] rsync → ${remote}:${remoteDist}`);
run("ssh", [...sshBase, remote, `mkdir -p ${remoteDist}`]);
run("rsync", [
  "-az",
  "--delete",
  "-e",
  `ssh ${sshBase.join(" ")}`,
  `${DIST}/`,
  `${remote}:${remoteDist}/`,
]);

const remoteScript = `
set -euo pipefail
cd ${remoteRoot}
git submodule update --init --recursive || true
corepack enable
pnpm install --frozen-lockfile --ignore-scripts
pnpm --filter @dkit/shared build
pnpm --filter @dkit/schema build
pnpm --filter @kurbo/dkit build
cd ${remoteRoot}/deploy
test -f .env || cp .env.example .env
set -a; . ./.env; set +a
export DKIT_DEMO_TOKEN="\${DKIT_DEMO_TOKEN:?set DKIT_DEMO_TOKEN in deploy/.env}"
export COMPOSE_DIR=${remoteRoot}/deploy
# Demo services only — do not recreate www
docker compose --profile demos up -d --force-recreate --no-deps \\
  demo-blog-cms demo-blog \\
  demo-artist-cms demo-artist \\
  demo-business-cms demo-business \\
  demo-restaurant-cms demo-restaurant \\
  demo-influencer-cms demo-influencer
bash ${remoteRoot}/docker/demo/sync-all.sh
`;

console.log("[demos:push] remote compose + sync");
run("ssh", [...sshBase, remote, remoteScript]);
console.log("[demos:push] done");
