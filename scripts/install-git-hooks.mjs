#!/usr/bin/env node
/**
 * Point this clone at .githooks:
 * - pre-commit: auto-commit registry-premium with same message + stage pointer
 * - commit-msg: strip AI co-authors
 * - pre-push: block AI co-author trailers
 * Repo-local only — does not touch global git config.
 * No-op in Docker / pack installs (no .git).
 */
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL("..", import.meta.url)));
const hooks = join(root, ".githooks");

if (!existsSync(join(root, ".git")) || !existsSync(hooks)) {
  console.log("git hooks: skip (not a full git checkout)");
  process.exit(0);
}

for (const name of [
  "pre-commit",
  "prepare-commit-msg",
  "post-commit",
  "commit-msg",
  "pre-push",
]) {
  const p = join(hooks, name);
  if (existsSync(p)) chmodSync(p, 0o755);
}

execFileSync("git", ["config", "core.hooksPath", ".githooks"], {
  cwd: root,
  stdio: "inherit",
});

console.log(
  "git hooks: core.hooksPath=.githooks (AI co-author blocked; premium auto-commit via prepare-commit-msg + post-commit amend)",
);
