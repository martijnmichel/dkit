import type { ProgressReporter } from "../types.js";
import {
  ensureRailwayBin,
  railwayWhoamiOk,
  runRailwayLogin,
} from "./cli.js";
import { readRailwayConfig, sessionAccessToken } from "./session.js";
import { readEnvFileToken } from "./env-token.js";

export type EnsureRailwayAuthOpts = {
  env?: NodeJS.ProcessEnv;
  /** Run `railway login` when no token (default true). Login only mints a token. */
  interactive?: boolean;
  browserless?: boolean;
  onProgress?: ProgressReporter;
  cwd?: string;
  /** Project root for `.env.local` / `.env` RAILWAY_TOKEN. */
  projectRoot?: string;
};

/**
 * Resolve a Railway API bearer token (account or project-scoped).
 * Order: explicit env → project `.env.local` / `.env` → `~/.railway/config.json`.
 */
export function resolveRailwayToken(
  env: NodeJS.ProcessEnv = process.env,
  projectRoot?: string,
): string | null {
  const fromEnv = env.RAILWAY_TOKEN?.trim() || env.RAILWAY_API_TOKEN?.trim();
  if (fromEnv) return fromEnv;

  if (projectRoot) {
    const fromFile = readEnvFileToken(projectRoot, [
      "RAILWAY_TOKEN",
      "RAILWAY_API_TOKEN",
    ]);
    if (fromFile) return fromFile;
  }

  return sessionAccessToken(readRailwayConfig());
}

/** @deprecated Use resolveRailwayToken. */
export function resolveRailwayAuth(
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  return resolveRailwayToken(env);
}

/**
 * Ensure we have a Railway GraphQL/API bearer token.
 * Optionally runs `railway login` once to populate `~/.railway/config.json`
 * (token acquisition only — provision/deploy use the API, not the CLI).
 */
export async function ensureRailwayAuth(
  opts: EnsureRailwayAuthOpts = {},
): Promise<{ token: string }> {
  const env = opts.env ?? process.env;
  const report = opts.onProgress ?? (() => undefined);
  const cwd = opts.cwd ?? opts.projectRoot ?? process.cwd();

  let token = resolveRailwayToken(env, opts.projectRoot ?? cwd);
  if (token) {
    report({ step: "auth", message: "Railway API token ready" });
    return { token };
  }

  if (opts.interactive === false) {
    throw new Error(missingRailwayTokenMessage());
  }

  report({
    step: "auth",
    message: "No RAILWAY_TOKEN — opening railway login to mint a session…",
  });

  const bin = await ensureRailwayBin({
    env,
    onProgress: report,
    autoInstall: true,
  });

  if (!railwayWhoamiOk(bin, env)) {
    await runRailwayLogin(bin, {
      browserless: opts.browserless,
      env,
      cwd,
    });
  }

  token = resolveRailwayToken(env, opts.projectRoot ?? cwd);
  if (!token) {
    throw new Error(
      [
        "railway login finished but no API token was found in ~/.railway/config.json.",
        "Create a token at https://railway.com/account/tokens",
        "Then: export RAILWAY_TOKEN=…   or add it to .env.local",
      ].join("\n"),
    );
  }

  report({ step: "auth", message: "Railway API token ready" });
  return { token };
}

export function missingRailwayTokenMessage(): string {
  return [
    "Missing Railway API token.",
    "Set RAILWAY_TOKEN (account or project token), or add it to .env.local.",
    "Create one: https://railway.com/account/tokens",
    "Or run: railway login  (writes a session into ~/.railway/config.json)",
  ].join("\n");
}
