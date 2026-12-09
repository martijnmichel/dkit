import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const helpersDir = path.dirname(fileURLToPath(import.meta.url));
export const cliPackageRoot = path.resolve(helpersDir, "../..");
export const monorepoRoot = path.resolve(cliPackageRoot, "../..");
export const fixturesRoot = path.join(cliPackageRoot, "test", "fixtures");
export const cliBinSrc = path.join(cliPackageRoot, "src", "bin.ts");

/** Free registry modules installed by consumer `dkit add` (no premium). */
export const FREE_MODULES = [
  "blog",
  "pages",
  "projects",
  "services",
  "team",
  "testimonials",
  "faq",
  "contact-form",
  "booking-form",
  "navigation",
  "settings",
] as const;

/** Absolute tsx loader — cwd is the fixture, so bare `--import tsx` fails. */
const tsxLoader = pathToFileURL(
  createRequire(path.join(cliPackageRoot, "package.json")).resolve("tsx"),
).href;

/** Copy a named fixture into a fresh temp directory. */
export function copyFixture(name: string): string {
  const src = path.join(fixturesRoot, name);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing fixture: ${src}`);
  }
  const dest = fs.mkdtempSync(path.join(os.tmpdir(), `dkit-${name}-`));
  fs.cpSync(src, dest, { recursive: true });
  return dest;
}

export type RunDkitResult = {
  status: number | null;
  stdout: string;
  stderr: string;
};

/** Spawn CLI from source via tsx (no dist build required). */
export function runDkit(cwd: string, args: string[]): RunDkitResult {
  const result = spawnSync(
    process.execPath,
    ["--import", tsxLoader, cliBinSrc, "--no-telemetry", ...args],
    {
      cwd,
      encoding: "utf8",
      env: {
        ...process.env,
        // Keep prompts from hanging if --yes is ever omitted.
        CI: "1",
        FORCE_COLOR: "0",
      },
    },
  );
  return {
    status: result.status,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}

/**
 * `dkit add --ui-only` every free module into a fixture.
 * Returns the last non-zero result, or the final success.
 */
export function installAllFreeModules(
  cwd: string,
  extraArgs: string[] = [],
): RunDkitResult {
  let last: RunDkitResult = { status: 0, stdout: "", stderr: "" };
  for (const id of FREE_MODULES) {
    last = runDkit(cwd, [
      "add",
      id,
      "--ui-only",
      "--force",
      "--yes",
      ...extraArgs,
    ]);
    if (last.status !== 0) return last;
  }
  return last;
}

/**
 * Point the fixture at a workspace example's node_modules so `next build`
 * can resolve `@directus/sdk`, React, etc. without a fresh install.
 */
export function linkExampleNodeModules(
  fixtureRoot: string,
  exampleName: "next" | "next-intl",
): void {
  const source = path.join(
    monorepoRoot,
    "examples",
    exampleName,
    "node_modules",
  );
  if (!fs.existsSync(source)) {
    throw new Error(
      `Missing ${source} — run pnpm install from the monorepo root first`,
    );
  }
  const dest = path.join(fixtureRoot, "node_modules");
  if (fs.existsSync(dest)) fs.rmSync(dest, { recursive: true, force: true });
  fs.symlinkSync(source, dest, "dir");
}

export type RunNextBuildResult = {
  status: number | null;
  stdout: string;
  stderr: string;
};

/** Production `next build` (includes `tsc`) in a fixture with linked deps. */
export function runNextBuild(cwd: string): RunNextBuildResult {
  const nextBin = path.join(cwd, "node_modules", ".bin", "next");
  if (!fs.existsSync(nextBin)) {
    throw new Error(`next binary missing at ${nextBin}`);
  }
  const result = spawnSync(nextBin, ["build"], {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      CI: "1",
      FORCE_COLOR: "0",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  });
  return {
    status: result.status,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}

export function readText(root: string, rel: string): string {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

export function exists(root: string, rel: string): boolean {
  return fs.existsSync(path.join(root, rel));
}

export function readJson<T>(root: string, rel: string): T {
  return JSON.parse(readText(root, rel)) as T;
}
