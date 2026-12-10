import { spawnSync } from "node:child_process";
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
 * Scaffold a new Next.js or Nuxt app into `cwd` using official CLIs + defaults.
 * Runs create-next-app / nuxi non-interactively.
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
    return { ok: true, command };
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
