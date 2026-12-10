import type { ProgressReporter } from "../types.js";
import {
  ensureRailwayBin,
  railwayWhoamiOk,
  runRailwayLogin,
} from "./cli.js";

export type EnsureRailwayAuthOpts = {
  env?: NodeJS.ProcessEnv;
  /** Run `railway login` when not signed in (default true). */
  interactive?: boolean;
  browserless?: boolean;
  onProgress?: ProgressReporter;
  cwd?: string;
};

/**
 * Ensure the Railway CLI is installed and the user is logged in.
 * Does not read or return API tokens — subsequent `railway …` commands
 * use the CLI session themselves.
 */
export async function ensureRailwayAuth(
  opts: EnsureRailwayAuthOpts = {},
): Promise<{ bin: string }> {
  const env = opts.env ?? process.env;
  const report = opts.onProgress ?? (() => undefined);
  const cwd = opts.cwd ?? process.cwd();

  const bin = await ensureRailwayBin({
    env,
    onProgress: report,
    autoInstall: true,
  });

  report({ step: "auth", message: "Checking Railway CLI login…" });

  if (!railwayWhoamiOk(bin, env)) {
    if (opts.interactive === false) {
      throw new Error(missingRailwayTokenMessage());
    }
    report({
      step: "auth",
      message: "Opening Railway CLI login (browser)…",
    });
    await runRailwayLogin(bin, {
      browserless: opts.browserless,
      env,
      cwd,
    });
    if (!railwayWhoamiOk(bin, env)) {
      throw new Error(
        "railway login finished but whoami failed — try: railway login",
      );
    }
  }

  report({ step: "auth", message: "Railway CLI session ready" });
  return { bin };
}

/** @deprecated Prefer ensureRailwayAuth — tokens are not used for CLI provision. */
export function resolveRailwayToken(
  _env: NodeJS.ProcessEnv = process.env,
): string | null {
  return null;
}

/** @deprecated Prefer ensureRailwayAuth. */
export function resolveRailwayAuth(
  _env: NodeJS.ProcessEnv = process.env,
): null {
  return null;
}

export function missingRailwayTokenMessage(): string {
  return [
    "Not signed in to Railway.",
    "Run: railway login",
    "Then: dkit setup --railway",
    "(Or install the CLI: https://docs.railway.com/guides/cli)",
  ].join("\n");
}
