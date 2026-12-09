import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.resolve(here, "../../registry");
const dest = path.resolve(here, "../vendor/registry");

function isPremiumAccess(access) {
  return access && access.tier === "premium";
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "package.json") continue;
    const s = path.join(from, entry.name);
    const d = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function assertNoPremiumLeak(root) {
  const walk = (dir, manifestName) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(p, manifestName);
        continue;
      }
      if (entry.name !== manifestName) continue;
      const manifest = readJson(p);
      if (isPremiumAccess(manifest.access)) {
        throw new Error(
          `Premium registry source leaked into public vendor: ${path.relative(dest, p)}`,
        );
      }
    }
  };
  walk(path.join(root, "modules"), "module.json");
  walk(path.join(root, "blocks"), "module.json");
  walk(path.join(root, "recipes"), "recipe.json");
}

const index = readJson(path.join(src, "registry.json"));
const publicItems = [];
const skipped = [];

for (const item of index.items) {
  if (isPremiumAccess(item.access) || item.remote === true) {
    // Keep catalog metadata (no local path) so `dkit list` / www can show Pro.
    const stub = { ...item, remote: true };
    delete stub.path;
    publicItems.push(stub);
    skipped.push(item.id);
    continue;
  }
  publicItems.push(item);
}

fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(dest, { recursive: true });

// Copy only free item trees + shared assets
const copyNames = new Set(["shared", "core"]);
for (const item of publicItems) {
  if (!item.path) continue;
  const top = item.path.split(/[\\/]/)[0];
  if (top) copyNames.add(top);
}

for (const name of fs.readdirSync(src)) {
  if (name === "registry.json") continue;
  if (name === "node_modules" || name === "package.json") continue;
  const from = path.join(src, name);
  const stat = fs.statSync(from);
  if (!stat.isDirectory()) {
    fs.copyFileSync(from, path.join(dest, name));
    continue;
  }
  if (name === "modules" || name === "blocks" || name === "recipes") {
    fs.mkdirSync(path.join(dest, name), { recursive: true });
    continue;
  }
  if (copyNames.has(name) || name === "shared" || name === "core") {
    copyDir(from, path.join(dest, name));
  }
}

for (const item of publicItems) {
  if (!item.path) continue;
  const from = path.join(src, item.path);
  const to = path.join(dest, item.path);
  if (!fs.existsSync(from)) {
    throw new Error(`Free registry item path missing: ${item.path}`);
  }
  copyDir(from, to);
}

fs.writeFileSync(
  path.join(dest, "registry.json"),
  JSON.stringify({ ...index, items: publicItems }, null, 2) + "\n",
);

assertNoPremiumLeak(dest);

console.log(`Copied free registry → ${dest}`);
if (skipped.length) {
  console.log(`Premium stubs (no source): ${skipped.join(", ")}`);
}
