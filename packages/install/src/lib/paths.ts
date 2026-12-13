import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function findProjectRoot(cwd = process.cwd()): string {
  let dir = cwd;
  for (;;) {
    if (
      fs.existsSync(path.join(dir, "package.json")) ||
      fs.existsSync(path.join(dir, "dkit.json"))
    ) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) return cwd;
    dir = parent;
  }
}

/** Bundled or monorepo registry root */
export function getBundledRegistryRoot(): string {
  // Demo / monorepo hosts: prefer live packages/registry over CLI vendor copy
  const monorepo = process.env.DKIT_MONOREPO_ROOT?.trim();
  if (monorepo) {
    const live = path.resolve(monorepo, "packages/registry");
    if (fs.existsSync(path.join(live, "registry.json"))) return live;
  }

  // Resolved from @dkit/install (dist/lib or src/lib) or CLI tsup bundle.
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(here, "../../../cli/vendor/registry"), // install dist/lib → cli/vendor
    path.resolve(here, "../../../../cli/vendor/registry"), // install src/lib → cli/vendor
    path.resolve(here, "../../../registry"), // install dist/lib → packages/registry
    path.resolve(here, "../../../../registry"), // install src/lib → packages/registry
    path.resolve(here, "../vendor/registry"), // CLI dist/bin.js → cli/vendor
    path.resolve(here, "../../vendor/registry"),
    path.resolve(process.cwd(), "packages/registry"),
    path.resolve(process.cwd(), "packages/cli/vendor/registry"),
  ];
  for (const c of candidates) {
    if (fs.existsSync(path.join(c, "registry.json"))) return c;
  }
  return candidates[0]!;
}

export function resolveAliasPath(
  alias: string,
  projectRoot: string,
): string {
  // Map @/… to project src or root — Next usually has @ -> .
  if (alias.startsWith("@/")) {
    const rest = alias.slice(2);
    const src = path.join(projectRoot, "src", rest);
    if (fs.existsSync(path.join(projectRoot, "src"))) return src;
    return path.join(projectRoot, rest);
  }
  return path.resolve(projectRoot, alias);
}
