import type { ProgressReporter } from "../types.js";
import {
  ensureRailwayBin,
  railwayWhoamiOk,
  runRailwayLogin,
} from "./cli.js";
import { missingRailwayTokenMessage } from "./token.js";

export type EnsureRailwayCliAuthOpts = {
  env?: NodeJS.ProcessEnv;
  interactive?: boolean;
  browserless?: boolean;
  onProgress?: ProgressReporter;
  cwd?: string;
};

/**
 * @deprecated Prefer GraphQL + {@link ensureRailwayAuth} token path.
 * Kept for Directus template provision until host.ts is fully API-based.
 */
export async function ensureRailwayCliAuth(
  opts: EnsureRailwayCliAuthOpts = {},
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
