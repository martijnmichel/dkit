#!/usr/bin/env node
/**
 * Deploy packed demos to the remote host: rsync → next build → compose.
 * Directus schema/seed runs only when sync.fingerprint changed (or --seed).
 *
 *   pnpm demos:push
 *   pnpm demos:push --only blog,business
 *   pnpm demos:push --seed          # force schema+seed
 *   pnpm demos:push --no-seed       # never touch Directus
 */
import fs from "node:fs";
import path from "node:path";
import {
  ALL,
  DIST,
  ROOT,
  packedRecipes,
  parseOnlyAndFlags,
  run,
  sshBash,
  sshConfig,
} from "./remote-env.mjs";

const ASSEMBLE_LOCAL = path.join(ROOT, "docker/demo/assemble-standalone.mjs");

let only;
let flags;
try {
  ({ only, flags } = parseOnlyAndFlags(process.argv.slice(2), [
    "--seed",
    "--no-seed",
  ]));
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
if (flags.has("--seed") && flags.has("--no-seed")) {
  console.error("Use either --seed or --no-seed, not both");
  process.exit(1);
}

const packed = packedRecipes(only);
if (!packed.length) {
  console.error("No docker/demo/dist/*/site — run pnpm demos:pack first");
  process.exit(1);
}
if (!fs.existsSync(ASSEMBLE_LOCAL)) {
  console.error("missing docker/demo/assemble-standalone.mjs");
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
const remoteAssemble = `${remoteRoot}/docker/demo/assemble-standalone.mjs`;
const idsList = packed.map((id) => `'${id}'`).join(" ");

/** @type {"auto"|"force"|"never"} */
const seedMode = flags.has("--seed")
  ? "force"
  : flags.has("--no-seed")
    ? "never"
    : "auto";

console.log(
  `[demos:push] rsync ${packed.join(", ")} → ${remote}:${remoteDist} (directus=${seedMode})`,
);
run("ssh", [
  ...sshBase,
  remote,
  `mkdir -p ${remoteDist} ${remoteRoot}/docker/demo`,
]);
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
    "--delete",
    "-e",
    `ssh ${sshBase.join(" ")}`,
    `${DIST}/`,
    `${remote}:${remoteDist}/`,
  ]);
}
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
# Unique dir + flock: a second demos:push must not rm -rf this tree mid-build
# (that surfaces as mass TS6053 "file not found" during next typecheck).
LOCK=/tmp/dkit-demo-push.lock
exec 9>"\$LOCK"
if ! flock -n 9; then
  echo "[demos:push] another push is running on this host (lock \$LOCK)" >&2
  exit 1
fi
BUILD_ROOT=\$(mktemp -d /tmp/dkit-demo-build.XXXXXX)
trap 'rm -rf "\$BUILD_ROOT"' EXIT

for id in ${idsList}; do
  site="\$DIST/\$id/site"
  runtime="\$DIST/\$id/runtime"
  build="\$BUILD_ROOT/\$id"
  echo "=== build \$id ==="
  t0=\$(date +%s)
  rm -rf "\$build"
  cp -a "\$site" "\$build"
  cd "\$build"
  # Drop any incremental cache from a prior tree; avoid stale file lists.
  rm -f tsconfig.tsbuildinfo
  pnpm install
  pnpm exec next build
  node "\$ASSEMBLE" "\$build" "\$runtime"
  rm -rf "\$build"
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

SEED_MODE=${seedMode}
SYNC_IDS=()
for id in ${idsList}; do
  fp="\$DIST/\$id/sync.fingerprint"
  synced="\$DIST/\$id/.synced-fingerprint"
  case "\$SEED_MODE" in
    never) ;;
    force) SYNC_IDS+=("\$id") ;;
    auto)
      if [ ! -f "\$fp" ]; then
        echo "[demos:push] \$id: no sync.fingerprint — sync"
        SYNC_IDS+=("\$id")
      elif [ ! -f "\$synced" ] || ! cmp -s "\$fp" "\$synced"; then
        echo "[demos:push] \$id: schema/seed fingerprint changed — sync"
        SYNC_IDS+=("\$id")
      else
        echo "[demos:push] \$id: Directus unchanged — skip sync"
      fi
      ;;
  esac
done

if [ "\${#SYNC_IDS[@]}" -gt 0 ]; then
  export DKIT_DEMO_SYNC_IDS="\${SYNC_IDS[*]}"
  bash ${remoteRoot}/docker/demo/sync-all.sh
else
  echo "[demos:push] no Directus sync needed"
fi
`;

console.log("[demos:push] remote build + compose");
sshBash(sshBase, remote, remoteScript);
console.log("[demos:push] done");
