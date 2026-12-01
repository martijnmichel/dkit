import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const helpersDir = path.dirname(fileURLToPath(import.meta.url));
export const cliPackageRoot = path.resolve(helpersDir, "../..");
export const fixturesRoot = path.join(cliPackageRoot, "test", "fixtures");
export const cliBinSrc = path.join(cliPackageRoot, "src", "bin.ts");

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

export function readText(root: string, rel: string): string {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

export function exists(root: string, rel: string): boolean {
  return fs.existsSync(path.join(root, rel));
}

export function readJson<T>(root: string, rel: string): T {
  return JSON.parse(readText(root, rel)) as T;
}
