#!/usr/bin/env node
/**
 * Force Directus schema + seed for packed demos on the remote host (no Next rebuild).
 *
 *   pnpm demos:seed
 *   pnpm demos:seed --only blog,restaurant
 */
import path from "node:path";
import {
  DIST,
  ROOT,
  packedRecipes,
  parseOnlyAndFlags,
  run,
  sshBash,
  sshConfig,
} from "./remote-env.mjs";

let only;
try {
  ({ only } = parseOnlyAndFlags(process.argv.slice(2), []));
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}

const packed = packedRecipes(only);
if (!packed.length) {
  console.error("No docker/demo/dist/*/site — run pnpm demos:pack first");
  process.exit(1);
}

let cfg;
try {
  cfg = sshConfig();
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}

const { sshBase, remote, remoteRoot } = cfg;
const remoteDist = `${remoteRoot}/docker/demo/dist`;
const idsList = packed.map((id) => `'${id}'`).join(" ");

console.log(`[demos:seed] ${packed.join(", ")} → ${remote}`);
run("rsync", [
  "-az",
  "-e",
  `ssh ${sshBase.join(" ")}`,
  path.join(ROOT, "docker/demo/sync-all.sh"),
  `${remote}:${remoteRoot}/docker/demo/sync-all.sh`,
]);
// Ensure fingerprints from local pack are on the server for .synced write.
// With --only, sync just those recipe dirs so siblings on the remote stay put.
if (only.length) {
  for (const id of packed) {
    run("rsync", [
      "-az",
      "--delete",
      "-e",
      `ssh ${sshBase.join(" ")}`,
      `${path.join(DIST, id)}/`,
      `${remote}:${remoteDist}/${id}/`,
    ]);
  }
} else {
  run("rsync", [
    "-az",
    "-e",
    `ssh ${sshBase.join(" ")}`,
    `${DIST}/`,
    `${remote}:${remoteDist}/`,
  ]);
}
// Recipe seed overlays + CLI (remote create reads monorepo registry)
for (const rel of [
  "packages/registry/recipes",
  "packages/registry-premium/recipes",
  "packages/cli/dist",
]) {
  run("rsync", [
    "-az",
    "-e",
    `ssh ${sshBase.join(" ")}`,
    `${path.join(ROOT, rel)}/`,
    `${remote}:${remoteRoot}/${rel}/`,
  ]);
}

const remoteScript = `
set -euo pipefail
export NVM_DIR="\$HOME/.nvm"
# shellcheck disable=SC1091
[ -s "\$NVM_DIR/nvm.sh" ] && . "\$NVM_DIR/nvm.sh"
nvm use 20 >/dev/null 2>&1 || nvm use default >/dev/null || true
command -v node >/dev/null || { echo "node not found after nvm" >&2; exit 1; }
corepack enable >/dev/null 2>&1 || true

cd ${remoteRoot}
if [ ! -f packages/cli/dist/bin.js ]; then
  pnpm install --frozen-lockfile --ignore-scripts
  pnpm --filter @dkit/shared build
  pnpm --filter @dkit/schema build
  pnpm --filter @kurbo/dkit build
fi

cd ${remoteRoot}/deploy
test -f .env || cp .env.example .env
set -a; . ./.env; set +a
export DKIT_DEMO_TOKEN="\${DKIT_DEMO_TOKEN:?set DKIT_DEMO_TOKEN in deploy/.env}"
export COMPOSE_DIR=${remoteRoot}/deploy
export DKIT_DEMO_SYNC_IDS="${packed.join(" ")}"
bash ${remoteRoot}/docker/demo/sync-all.sh
`;

sshBash(sshBase, remote, remoteScript);
console.log("[demos:seed] done");
