import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { detectPackageManager } from "./framework.js";

/** True when `pkg` is listed in package.json dependencies. */
export function hasDependency(projectRoot: string, pkg: string): boolean {
  const pkgPath = path.join(projectRoot, "package.json");
  if (!fs.existsSync(pkgPath)) return false;
  try {
    const json = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    return Boolean(json.dependencies?.[pkg] || json.devDependencies?.[pkg]);
  } catch {
    return false;
  }
}

/** Install a dependency with the project's package manager. */
export function installDependency(
  projectRoot: string,
  pkg: string,
  opts: { dev?: boolean } = {},
): { ok: boolean; skipped: boolean; command: string; status: number | null } {
  if (hasDependency(projectRoot, pkg)) {
    return { ok: true, skipped: true, command: "", status: 0 };
  }
  const pm = detectPackageManager(projectRoot);
  const args =
    pm === "npm"
      ? opts.dev
        ? ["install", "-D", pkg]
        : ["install", pkg]
      : pm === "yarn"
        ? opts.dev
          ? ["add", "-D", pkg]
          : ["add", pkg]
        : opts.dev
          ? ["add", "-D", pkg]
          : ["add", pkg]; // pnpm, bun
  const command = `${pm} ${args.join(" ")}`;
  // Quiet Node DEP0169 (`url.parse`) from package-manager / lockfile tooling.
  const nodeOpts = [process.env.NODE_OPTIONS, "--disable-warning=DEP0169"]
    .filter(Boolean)
    .join(" ");
  const res = spawnSync(pm, args, {
    cwd: projectRoot,
    stdio: "inherit",
    shell: false,
    env: { ...process.env, NODE_OPTIONS: nodeOpts },
  });
  return {
    ok: res.status === 0,
    skipped: false,
    command,
    status: res.status,
  };
}
