#!/usr/bin/env node
/**
 * @deprecated Demo sync runs on the host via sync-all.sh (local CLI +
 * DKIT_ALLOW_LOCAL_PREMIUM). Kept only so older images that still CMD this
 * file fail with a clear message.
 */
console.error(
  "[demo-sync] removed from containers — use host: bash docker/demo/sync-all.sh (after pnpm demos:pack)",
);
process.exit(1);
