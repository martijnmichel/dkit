import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Framework } from "@dkit/shared";
import {
  detectPackageManager,
  type PackageManager,
} from "./framework.js";

export type ScaffoldResult = {
  ok: boolean;
  command: string;
  error?: string;
};

/**
 * Files `dkit create` may write before `create-next-app` (Railway / env).
 * create-next-app refuses non-empty dirs — these are stashed for the scaffold.
 */
export const CREATE_BOOTSTRAP_FILES = [
  ".env",
  ".env.local",
  "dkit.json",
] as const;

export function isCreateBootstrapOnlyDir(entries: string[]): boolean {
  if (!entries.length) return true;
  const allowed = new Set<string>(CREATE_BOOTSTRAP_FILES);
  return entries.every((f) => allowed.has(f));
}

function pmFlag(pm: PackageManager): string {
  switch (pm) {
    case "pnpm":
      return "--use-pnpm";
    case "yarn":
      return "--use-yarn";
    case "bun":
      return "--use-bun";
    default:
      return "--use-npm";
  }
}

/**
 * Move known bootstrap files out of `cwd` so create-next-app accepts `.`,
 * then restore (merge `.env.local` if scaffold also wrote one).
 */
function withStashedBootstrapFiles<T>(cwd: string, run: () => T): T {
  const present = CREATE_BOOTSTRAP_FILES.filter((name) =>
    fs.existsSync(path.join(cwd, name)),
  );
  if (!present.length) return run();

  const stashRoot = fs.mkdtempSync(path.join(os.tmpdir(), "dkit-scaffold-"));
  try {
    for (const name of present) {
      fs.renameSync(path.join(cwd, name), path.join(stashRoot, name));
    }
    const result = run();
    for (const name of present) {
      const from = path.join(stashRoot, name);
      const to = path.join(cwd, name);
      if (!fs.existsSync(from)) continue;
      if (name === ".env.local" && fs.existsSync(to)) {
        // Prefer dkit Directus keys; keep any scaffold keys underneath.
        const scaffoldEnv = fs.readFileSync(to, "utf8");
        const dkitEnv = fs.readFileSync(from, "utf8");
        fs.writeFileSync(to, `${scaffoldEnv.trimEnd()}\n\n${dkitEnv.trimEnd()}\n`, "utf8");
        fs.unlinkSync(from);
      } else if (!fs.existsSync(to)) {
        fs.renameSync(from, to);
      } else {
        // dkit.json / .env: keep scaffold file, drop stash (install rewrites dkit.json)
        fs.unlinkSync(from);
      }
    }
    return result;
  } finally {
    fs.rmSync(stashRoot, { recursive: true, force: true });
  }
}

/**
 * Scaffold a new Next.js or Nuxt app into `cwd` using official CLIs + defaults.
 * Runs create-next-app / nuxi non-interactively.
 * Stashes `.env` / `.env.local` / `dkit.json` if present (Railway-before-scaffold).
 */
export function scaffoldFrameworkApp(
  cwd: string,
  framework: Framework,
  packageManager?: PackageManager,
): ScaffoldResult {
  const pm = packageManager ?? detectPackageManager(cwd);

  if (framework === "next") {
    const args = [
      "create-next-app@latest",
      ".",
      "--yes",
      "--ts",
      "--eslint",
      "--tailwind",
      "--app",
      "--no-src-dir",
      "--import-alias",
      "@/*",
      "--turbopack",
      pmFlag(pm),
    ];
    const command = `npx ${args.join(" ")}`;
    return withStashedBootstrapFiles(cwd, () => {
      const res = spawnSync("npx", args, {
        cwd,
        stdio: ["ignore", "pipe", "pipe"],
        shell: false,
        encoding: "utf8",
        env: {
          ...process.env,
          // Keep create-next-app / package managers quiet when possible
          npm_config_loglevel: "error",
          NPM_CONFIG_UPDATE_NOTIFIER: "false",
        },
      });
      if (res.status !== 0) {
        return {
          ok: false,
          command,
          error: scaffoldFailure(
            "create-next-app",
            res.status,
            res.stderr,
            res.stdout,
          ),
        };
      }
      // create-next-app ships ESLint 10 + plugins whose peers still say ^9 —
      // silence harmless pnpm WARN noise on later `pnpm add` (lucide, etc.).
      ensurePnpmEslintPeerRules(cwd);
      return { ok: true, command };
    });
  }

  if (framework === "nuxt") {
    const args = [
      "nuxi@latest",
      "init",
      ".",
      "--force",
      "--packageManager",
      pm,
      "--no-gitInit",
      "--no-modules",
    ];
    const command = `npx ${args.join(" ")}`;
    return withStashedBootstrapFiles(cwd, () => {
      const res = spawnSync("npx", args, {
        cwd,
        stdio: ["ignore", "pipe", "pipe"],
        shell: false,
        encoding: "utf8",
        env: process.env,
      });
      if (res.status !== 0) {
        return {
          ok: false,
          command,
          error: scaffoldFailure("nuxi init", res.status, res.stderr, res.stdout),
        };
      }
      return { ok: true, command };
    });
  }

  return {
    ok: false,
    command: "",
    error: `Scaffolding for "${framework}" is not supported yet`,
  };
}

function scaffoldFailure(
  label: string,
  status: number | null,
  stderr?: string | null,
  stdout?: string | null,
): string {
  const detail = [stderr, stdout]
    .filter((s): s is string => Boolean(s?.trim()))
    .join("\n")
    .trim()
    .slice(-800);
  return detail
    ? `${label} failed:\n${detail}`
    : `${label} exited with code ${status ?? "unknown"}`;
}

/**
 * Next 16 + eslint-config-next use ESLint 10; bundled plugins still declare
 * peers through ESLint 9. Allow eslint@10 so `pnpm add` doesn't spam WARNs.
 */
export function ensurePnpmEslintPeerRules(projectRoot: string): boolean {
  const pkgPath = path.join(projectRoot, "package.json");
  if (!fs.existsSync(pkgPath)) return false;
  let pkg: Record<string, unknown>;
  try {
    pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as Record<
      string,
      unknown
    >;
  } catch {
    return false;
  }

  const pnpmField =
    pkg.pnpm && typeof pkg.pnpm === "object" && !Array.isArray(pkg.pnpm)
      ? ({ ...(pkg.pnpm as Record<string, unknown>) } as Record<string, unknown>)
      : {};
  const rules =
    pnpmField.peerDependencyRules &&
    typeof pnpmField.peerDependencyRules === "object" &&
    !Array.isArray(pnpmField.peerDependencyRules)
      ? ({
          ...(pnpmField.peerDependencyRules as Record<string, unknown>),
        } as Record<string, unknown>)
      : {};

  const allowed =
    rules.allowedVersions &&
    typeof rules.allowedVersions === "object" &&
    !Array.isArray(rules.allowedVersions)
      ? ({
          ...(rules.allowedVersions as Record<string, string>),
        } as Record<string, string>)
      : {};

  const patches: Record<string, string> = {
    "eslint-plugin-import>eslint": "10",
    "eslint-plugin-jsx-a11y>eslint": "10",
    "eslint-plugin-react>eslint": "10",
  };
  let changed = false;
  for (const [key, ver] of Object.entries(patches)) {
    if (allowed[key] !== ver) {
      allowed[key] = ver;
      changed = true;
    }
  }
  if (!changed) return false;

  rules.allowedVersions = allowed;
  pnpmField.peerDependencyRules = rules;
  pkg.pnpm = pnpmField;
  fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, "utf8");
  return true;
}
