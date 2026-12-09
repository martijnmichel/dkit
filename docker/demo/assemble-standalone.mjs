#!/usr/bin/env node
/**
 * Copy Next standalone output to runtimeDir (preserves pnpm relative symlinks).
 * Usage: node assemble-standalone.mjs <siteDir> <runtimeDir>
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const siteRoot = path.resolve(process.argv[2] || "");
const runtimeOut = path.resolve(process.argv[3] || "");
if (!siteRoot || !runtimeOut) {
  console.error("usage: assemble-standalone.mjs <siteDir> <runtimeDir>");
  process.exit(1);
}

const standalone = path.join(siteRoot, ".next/standalone");
const serverJs = path.join(standalone, "server.js");
if (!fs.existsSync(serverJs)) {
  throw new Error(`missing ${serverJs} — did next build with output: "standalone"?`);
}

fs.rmSync(runtimeOut, { recursive: true, force: true });
fs.mkdirSync(runtimeOut, { recursive: true });

// Preserve relative .pnpm symlinks (do not dereference).
const cp = spawnSync(
  "cp",
  ["-a", `${standalone}/.`, runtimeOut],
  { stdio: "inherit" },
);
if (cp.status !== 0) throw new Error("cp standalone failed");

const staticSrc = path.join(siteRoot, ".next/static");
if (fs.existsSync(staticSrc)) {
  fs.mkdirSync(path.join(runtimeOut, ".next"), { recursive: true });
  const st = spawnSync("cp", ["-a", staticSrc, path.join(runtimeOut, ".next/static")], {
    stdio: "inherit",
  });
  if (st.status !== 0) throw new Error("cp static failed");
}

const publicSrc = path.join(siteRoot, "public");
if (fs.existsSync(publicSrc)) {
  const pub = spawnSync("cp", ["-a", publicSrc, path.join(runtimeOut, "public")], {
    stdio: "inherit",
  });
  if (pub.status !== 0) throw new Error("cp public failed");
}

if (!fs.existsSync(path.join(runtimeOut, "server.js"))) {
  throw new Error("server.js missing after assemble");
}
if (!fs.existsSync(path.join(runtimeOut, "node_modules/next"))) {
  throw new Error("node_modules/next missing after assemble");
}

console.log(`assembled ${runtimeOut}`);
