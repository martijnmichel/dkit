#!/usr/bin/env node
/**
 * Push packages/registry-premium (submodule) to origin, committing first if
 * needed. Parent commits already auto-commit the submodule via `.githooks/commit-msg`
 * (same message); this script is for pushing the private premium remote.
 *
 * Usage: pnpm premium:push [--message "…"]
 */
import { execFileSync, execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const prem = path.join(root, "packages/registry-premium");

function sh(cmd, cwd = root) {
  return execSync(cmd, { cwd, encoding: "utf8" }).trim();
}

function shInherit(cmd, cwd = root) {
  execSync(cmd, { cwd, stdio: "inherit" });
}

if (!fs.existsSync(path.join(prem, ".git")) && !fs.existsSync(path.join(root, ".gitmodules"))) {
  console.error("packages/registry-premium is not a git submodule");
  process.exit(1);
}

const status = sh("git status --porcelain", prem);
if (!status) {
  console.log("premium: no local changes");
} else {
  const msgIdx = process.argv.indexOf("--message");
  const message =
    msgIdx >= 0 && process.argv[msgIdx + 1]
      ? process.argv[msgIdx + 1]
      : `chore(premium): sync ${new Date().toISOString().slice(0, 10)}`;

  shInherit("git add -A", prem);
  execFileSync("git", ["commit", "-m", message], {
    cwd: prem,
    stdio: "inherit",
  });
}

// Push even when the submodule was already committed locally. Parent commits
// auto-commit registry-premium, but they do not push the private remote.
let upstream = "";
try {
  upstream = sh("git rev-parse @{upstream}", prem);
} catch {
  upstream = "";
}
const head = sh("git rev-parse HEAD", prem);
if (upstream && upstream === head) {
  console.log("premium: already on origin");
} else {
  shInherit("git push origin HEAD", prem);
  console.log("premium: pushed to origin");
}

shInherit("git add packages/registry-premium", root);
const parentStatus = sh("git status --porcelain packages/registry-premium");
if (parentStatus) {
  console.log(
    "premium: staged submodule pointer on parent — commit the parent when ready",
  );
} else {
  console.log("premium: parent already points at current submodule SHA");
}
