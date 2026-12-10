/**
 * Shared deploy/.env.local + SSH helpers for demos:push / demos:seed.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
export const DIST = path.join(ROOT, "docker/demo/dist");
export const ALL = ["blog", "artist", "business", "restaurant", "influencer"];

export function loadEnvLocal() {
  const file = path.join(ROOT, "deploy/.env.local");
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

export function parseOnlyAndFlags(argv, allowedFlags = []) {
  /** @type {string[]} */
  let only = [];
  const flags = new Set();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--") continue;
    if (a === "--only" || a.startsWith("--only=")) {
      const raw = a.startsWith("--only=")
        ? a.slice("--only=".length)
        : argv[++i];
      if (!raw?.trim()) {
        throw new Error("--only requires a comma-separated list");
      }
      only = raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      continue;
    }
    if (a.startsWith("--") && allowedFlags.includes(a)) {
      flags.add(a);
      continue;
    }
    if (a.startsWith("-")) {
      throw new Error(
        `Unknown flag: ${a} (supported: --only${allowedFlags.length ? `, ${allowedFlags.join(", ")}` : ""})`,
      );
    }
    throw new Error(`Unexpected argument: ${a}`);
  }
  return { only, flags };
}

export function packedRecipes(filterIds) {
  const ids = filterIds.length ? filterIds : ALL;
  return ids.filter((id) => {
    if (!ALL.includes(id)) {
      throw new Error(`Unknown recipe "${id}". Known: ${ALL.join(", ")}`);
    }
    return fs.existsSync(path.join(DIST, id, "site", "dkit.json"));
  });
}

export function sshConfig() {
  loadEnvLocal();
  const host = process.env.DEPLOY_HOST;
  const user = process.env.DEPLOY_USER;
  const remoteRoot = process.env.DKIT_REMOTE_ROOT;
  let key = process.env.DEPLOY_SSH_KEY;
  if (key?.startsWith("~/")) {
    key = path.join(os.homedir(), key.slice(2));
  }
  if (!host || !user || !remoteRoot) {
    throw new Error(
      "Missing DEPLOY_HOST / DEPLOY_USER / DKIT_REMOTE_ROOT — create deploy/.env.local (gitignored)",
    );
  }
  const sshBase = ["-o", "StrictHostKeyChecking=accept-new"];
  if (key) sshBase.push("-i", key);
  return {
    host,
    user,
    remoteRoot,
    sshBase,
    remote: `${user}@${host}`,
  };
}

export function run(cmd, args) {
  const res = spawnSync(cmd, args, { stdio: "inherit" });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

/**
 * Remote `create --continue` reads schema/seed from the host monorepo.
 * Keep registry + CLI in sync with local (git pull alone can lag).
 * Local machine is the source of truth — no separate git-maintained copy needed.
 */
export function rsyncRegistryForSync(sshBase, remote, remoteRoot) {
  const ssh = `ssh ${sshBase.join(" ")}`;
  for (const rel of [
    "packages/registry",
    "packages/registry-premium",
    "packages/cli/dist",
    "packages/cli/vendor",
  ]) {
    const local = path.join(ROOT, rel);
    if (!fs.existsSync(local)) continue;
    run("ssh", [...sshBase, remote, `mkdir -p ${remoteRoot}/${rel}`]);
    // Preserve remote .git (submodules); local is content source of truth.
    run("rsync", [
      "-az",
      "--delete",
      "--exclude",
      ".git",
      "-e",
      ssh,
      `${local}/`,
      `${remote}:${remoteRoot}/${rel}/`,
    ]);
  }
}

/**
 * Upload packed `site/` + sync fingerprint only.
 * Never `--delete` the recipe dir — that would wipe remote `runtime/`
 * (assembled by demos:push; not present in local pack).
 */
export function rsyncPackedSites(sshBase, remote, remoteDist, ids) {
  const ssh = `ssh ${sshBase.join(" ")}`;
  for (const id of ids) {
    const localSite = path.join(DIST, id, "site");
    const localFp = path.join(DIST, id, "sync.fingerprint");
    run("ssh", [...sshBase, remote, `mkdir -p ${remoteDist}/${id}`]);
    run("rsync", [
      "-az",
      "--delete",
      "-e",
      ssh,
      `${localSite}/`,
      `${remote}:${remoteDist}/${id}/site/`,
    ]);
    if (fs.existsSync(localFp)) {
      run("rsync", [
        "-az",
        "-e",
        ssh,
        localFp,
        `${remote}:${remoteDist}/${id}/sync.fingerprint`,
      ]);
    }
  }
}

export function sshBash(sshBase, remote, script) {
  const res = spawnSync("ssh", [...sshBase, remote, "bash", "-s"], {
    stdio: ["pipe", "inherit", "inherit"],
    input: script,
  });
  if (res.status !== 0) process.exit(res.status ?? 1);
}
