#!/usr/bin/env node
/**
 * Deploy packed demo sites to production host: rsync → native next build → compose → seed.
 *
 * Local:  pnpm demos:pack [--only blog,…]
 * Remote: pnpm demos:push
 *
 * Env from deploy/.env.local (gitignored):
 *   DEPLOY_HOST, DEPLOY_USER, optional DEPLOY_SSH_KEY, DKIT_REMOTE_ROOT
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DIST = path.join(ROOT, "docker/demo/dist");
const ASSEMBLE_LOCAL = path.join(ROOT, "docker/demo/assemble-standalone.mjs");
const DEPLOY_ENV_LOCAL = path.join(ROOT, "deploy/.env.local");
const ALL = ["blog", "artist", "business", "restaurant", "influencer"];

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

const packed = ALL.filter((id) =>
  fs.existsSync(path.join(DIST, id, "site", "dkit.json")),
);
if (!packed.length) {
  console.error("No docker/demo/dist/*/site — run pnpm demos:pack first");
  process.exit(1);
}
if (!fs.existsSync(ASSEMBLE_LOCAL)) {
  console.error("missing docker/demo/assemble-standalone.mjs");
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
const remoteAssemble = `${remoteRoot}/docker/demo/assemble-standalone.mjs`;

console.log(`[demos:push] rsync ${packed.join(", ")} → ${remote}:${remoteDist}`);
run("ssh", [...sshBase, remote, `mkdir -p ${remoteDist} ${remoteRoot}/docker/demo`]);
run("rsync", [
  "-az",
  "--delete",
  "-e",
  `ssh ${sshBase.join(" ")}`,
  `${DIST}/`,
  `${remote}:${remoteDist}/`,
]);
run("rsync", [
  "-az",
  "-e",
  `ssh ${sshBase.join(" ")}`,
  ASSEMBLE_LOCAL,
  `${remote}:${remoteAssemble}`,
]);
run("rsync", [
  "-az",
  "-e",
  `ssh ${sshBase.join(" ")}`,
  path.join(ROOT, "docker/demo/sync-all.sh"),
  `${remote}:${remoteRoot}/docker/demo/sync-all.sh`,
]);

const idsList = packed.map((id) => `'${id}'`).join(" ");

const remoteScript = `
set -euo pipefail
export NVM_DIR="\$HOME/.nvm"
# shellcheck disable=SC1091
[ -s "\$NVM_DIR/nvm.sh" ] && . "\$NVM_DIR/nvm.sh"
nvm use 20 >/dev/null 2>&1 || nvm use default >/dev/null || true
command -v node >/dev/null || { echo "node not found after nvm" >&2; exit 1; }
corepack enable >/dev/null 2>&1 || true

cd ${remoteRoot}
git submodule update --init --recursive || true
if [ ! -f packages/cli/dist/bin.js ]; then
  pnpm install --frozen-lockfile --ignore-scripts
  pnpm --filter @dkit/shared build
  pnpm --filter @dkit/schema build
  pnpm --filter @kurbo/dkit build
fi

DIST=${remoteDist}
ASSEMBLE=${remoteAssemble}
# Build outside the monorepo so pnpm does not attach to the workspace
BUILD_ROOT=/tmp/dkit-demo-build
rm -rf "\$BUILD_ROOT"
mkdir -p "\$BUILD_ROOT"

for id in ${idsList}; do
  site="\$DIST/\$id/site"
  runtime="\$DIST/\$id/runtime"
  build="\$BUILD_ROOT/\$id"
  echo "=== build \$id ==="
  t0=\$(date +%s)
  rm -rf "\$build"
  cp -a "\$site" "\$build"
  cd "\$build"
  pnpm install
  pnpm exec next build
  node "\$ASSEMBLE" "\$build" "\$runtime"
  echo "[demos:push] \$id built in \$(( \$(date +%s) - t0 ))s"
done

cd ${remoteRoot}/deploy
test -f .env || cp .env.example .env
set -a; . ./.env; set +a
export DKIT_DEMO_TOKEN="\${DKIT_DEMO_TOKEN:?set DKIT_DEMO_TOKEN in deploy/.env}"
export COMPOSE_DIR=${remoteRoot}/deploy

SERVICES=()
for id in ${idsList}; do
  SERVICES+=("demo-\$id-cms" "demo-\$id")
done
docker compose --profile demos up -d --force-recreate --no-deps "\${SERVICES[@]}"
bash ${remoteRoot}/docker/demo/sync-all.sh
`;

console.log("[demos:push] remote build + compose + sync");
{
  const res = spawnSync("ssh", [...sshBase, remote, "bash", "-s"], {
    stdio: ["pipe", "inherit", "inherit"],
    input: remoteScript,
  });
  if (res.status !== 0) process.exit(res.status ?? 1);
}
console.log("[demos:push] done");
