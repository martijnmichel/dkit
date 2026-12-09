#!/usr/bin/env node
/**
 * Rsync packed demos to production host and recreate + schema-sync.
 *
 * Env (or deploy/.env locally):
 *   DEPLOY_HOST, DEPLOY_USER
 *   DEPLOY_SSH_KEY optional path to key (else ssh agent)
 *   DKIT_REMOTE_ROOT default <app-root>
 *
 *   pnpm demos:pack && pnpm demos:push
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DIST = path.join(ROOT, "docker/demo/dist");
const DEPLOY_ENV = path.join(ROOT, "deploy/.env");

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

loadEnvFile(DEPLOY_ENV);

const host = process.env.DEPLOY_HOST;
const user = process.env.DEPLOY_USER;
const remoteRoot = process.env.DKIT_REMOTE_ROOT || "<app-root>";
const key = process.env.DEPLOY_SSH_KEY;

if (!host || !user) {
  console.error("Set DEPLOY_HOST and DEPLOY_USER (e.g. in deploy/.env)");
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
cd ${remoteRoot}/deploy
test -f .env || cp .env.example .env
set -a; . ./.env; set +a
export DKIT_DEMO_TOKEN="\${DKIT_DEMO_TOKEN:?set DKIT_DEMO_TOKEN in deploy/.env}"
export COMPOSE_DIR=${remoteRoot}/deploy
docker compose --profile demos up -d --force-recreate --remove-orphans
bash ${remoteRoot}/docker/demo/sync-all.sh
`;

console.log("[demos:push] remote compose + sync");
run("ssh", [...sshBase, remote, remoteScript]);
console.log("[demos:push] done");
