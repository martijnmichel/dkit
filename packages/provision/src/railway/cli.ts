import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { ProgressReporter } from "../types.js";

export function findRailwayBin(
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  const fromEnv = env.RAILWAY_BIN?.trim();
  if (fromEnv && fs.existsSync(fromEnv)) return fromEnv;

  const home = env.HOME || env.USERPROFILE;
  const candidates = [
    home ? path.join(home, ".railway", "bin", "railway") : null,
    home ? path.join(home, ".railway", "bin", "railway.exe") : null,
  ].filter(Boolean) as string[];

  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }

  const which = spawnSync(process.platform === "win32" ? "where" : "which", [
    "railway",
  ], {
    encoding: "utf8",
    env,
  });
  if (which.status === 0) {
    const line = which.stdout.split(/\r?\n/).map((s) => s.trim()).find(Boolean);
    if (line && fs.existsSync(line)) return line;
  }

  return null;
}

export function missingRailwayCliMessage(): string {
  return [
    "Could not install or find the Railway CLI.",
    "Install manually: https://docs.railway.com/guides/cli",
    "  brew install railway",
    "  npm i -g @railway/cli",
    "  curl -fsSL https://railway.com/install.sh | sh",
    "Then re-run: dkit setup --railway",
  ].join("\n");
}

export type EnsureRailwayBinOpts = {
  env?: NodeJS.ProcessEnv;
  onProgress?: ProgressReporter;
  autoInstall?: boolean;
};

export async function ensureRailwayBin(
  opts: EnsureRailwayBinOpts = {},
): Promise<string> {
  const env = opts.env ?? process.env;
  const report = opts.onProgress ?? (() => undefined);

  const existing = findRailwayBin(env);
  if (existing) return existing;

  if (opts.autoInstall === false) {
    throw new Error(missingRailwayCliMessage());
  }

  report({ step: "auth", message: "Installing Railway CLI…" });
  await installRailwayCli(env);

  const bin = findRailwayBin(env);
  if (!bin) {
    throw new Error(missingRailwayCliMessage());
  }
  report({ step: "auth", message: `Installed Railway CLI → ${bin}` });
  return bin;
}

async function installRailwayCli(env: NodeJS.ProcessEnv): Promise<void> {
  const errors: string[] = [];

  if (process.platform !== "win32") {
    try {
      await runShell(
        "curl -fsSL https://railway.com/install.sh | sh",
        env,
      );
      if (findRailwayBin(env)) return;
      errors.push("official install.sh did not place a railway binary");
    } catch (e) {
      errors.push(
        `install.sh failed: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }

  try {
    await runCommand("npm", ["install", "-g", "@railway/cli"], env);
    if (findRailwayBin(env)) return;
    errors.push("npm i -g @railway/cli completed but railway not on PATH");
  } catch (e) {
    errors.push(
      `npm install failed: ${e instanceof Error ? e.message : String(e)}`,
    );
  }

  throw new Error(
    [`Failed to install Railway CLI.`, ...errors.map((e) => `  - ${e}`)].join(
      "\n",
    ),
  );
}

export type RunRailwayOpts = {
  bin: string;
  args: string[];
  cwd: string;
  env?: NodeJS.ProcessEnv;
  /** Inherit stdio (login). Default pipes. */
  inherit?: boolean;
};

/** Run a railway subcommand; throw on non-zero exit. */
export async function runRailway(
  opts: RunRailwayOpts,
): Promise<{ stdout: string; stderr: string }> {
  const env = {
    ...process.env,
    ...opts.env,
    // Prefer non-interactive selections when flags are enough
    CI: opts.env?.CI ?? process.env.CI ?? "1",
  };

  if (opts.inherit) {
    await new Promise<void>((resolve, reject) => {
      const child = spawn(opts.bin, opts.args, {
        cwd: opts.cwd,
        env,
        stdio: "inherit",
      });
      child.on("error", reject);
      child.on("exit", (code, signal) => {
        if (code === 0) resolve();
        else {
          reject(
            new Error(
              signal
                ? `railway ${opts.args[0]} aborted (${signal})`
                : `railway ${opts.args.join(" ")} failed (exit ${code ?? "?"})`,
            ),
          );
        }
      });
    });
    return { stdout: "", stderr: "" };
  }

  return new Promise((resolve, reject) => {
    const child = spawn(opts.bin, opts.args, {
      cwd: opts.cwd,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (c: Buffer) => {
      stdout += c.toString();
    });
    child.stderr?.on("data", (c: Buffer) => {
      stderr += c.toString();
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
        return;
      }
      reject(
        new Error(
          [
            `railway ${opts.args.join(" ")} failed (exit ${code ?? "?"})`,
            stderr.trim() || stdout.trim(),
          ]
            .filter(Boolean)
            .join("\n"),
        ),
      );
    });
  });
}

/** Run railway and parse the last JSON object from stdout. */
export async function runRailwayJson<T>(
  opts: RunRailwayOpts,
): Promise<T> {
  const { stdout, stderr } = await runRailway(opts);
  const json = extractJson(stdout) ?? extractJson(stderr);
  if (json === null) {
    throw new Error(
      `railway ${opts.args.join(" ")} returned no JSON\n${stdout || stderr}`,
    );
  }
  return json as T;
}

function extractJson(text: string): unknown | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    /* try last JSON object in mixed output */
  }
  const start = trimmed.lastIndexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(trimmed.slice(start, end + 1));
    } catch {
      return null;
    }
  }
  const aStart = trimmed.lastIndexOf("[");
  const aEnd = trimmed.lastIndexOf("]");
  if (aStart >= 0 && aEnd > aStart) {
    try {
      return JSON.parse(trimmed.slice(aStart, aEnd + 1));
    } catch {
      return null;
    }
  }
  return null;
}

export function railwayWhoamiOk(
  bin: string,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const result = spawnSync(bin, ["whoami"], {
    encoding: "utf8",
    env: { ...env, CI: env.CI ?? "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  return result.status === 0;
}

export function runRailwayLogin(
  bin: string,
  opts: { browserless?: boolean; env?: NodeJS.ProcessEnv; cwd?: string } = {},
): Promise<void> {
  const args = ["login"];
  if (opts.browserless) args.push("--browserless");
  return runRailway({
    bin,
    args,
    cwd: opts.cwd ?? process.cwd(),
    env: opts.env,
    inherit: true,
  }).then(() => undefined);
}

function runShell(command: string, env: NodeJS.ProcessEnv): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, {
      env,
      shell: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stderr = "";
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr.trim() || `exit ${code ?? "unknown"}`));
    });
  });
}

function runCommand(
  cmd: string,
  args: string[],
  env: NodeJS.ProcessEnv,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stderr = "";
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr.trim() || `exit ${code ?? "unknown"}`));
    });
  });
}
