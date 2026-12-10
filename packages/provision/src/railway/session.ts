import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Railway CLI config uses camelCase on disk (`accessToken`).
 * Older / Rust serde dumps may use snake_case — accept both.
 */
export type RailwayUserSession = {
  token?: string | null;
  accessToken?: string | null;
  access_token?: string | null;
  refreshToken?: string | null;
  refresh_token?: string | null;
  tokenExpiresAt?: number | null;
  token_expires_at?: number | null;
  id?: string | null;
};

export type RailwayConfigFile = {
  user?: RailwayUserSession;
  [key: string]: unknown;
};

export function railwayConfigPath(
  home = os.homedir(),
): string {
  return path.join(home, ".railway", "config.json");
}

export function readRailwayConfig(
  home = os.homedir(),
): RailwayConfigFile {
  const file = railwayConfigPath(home);
  if (!fs.existsSync(file)) return { user: {} };
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as RailwayConfigFile;
  } catch {
    return { user: {} };
  }
}

export function writeRailwayConfig(
  config: RailwayConfigFile,
  home = os.homedir(),
): void {
  const file = railwayConfigPath(home);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`, "utf8");
}

/** Persist OAuth tokens in Railway CLI–compatible `~/.railway/config.json`. */
export function saveRailwayOauthTokens(opts: {
  accessToken: string;
  refreshToken?: string | null;
  expiresIn?: number | null;
  home?: string;
}): void {
  const home = opts.home ?? os.homedir();
  const config = readRailwayConfig(home);
  const user: RailwayUserSession = { ...(config.user ?? {}) };
  user.accessToken = opts.accessToken;
  user.access_token = undefined;
  if (opts.refreshToken) {
    user.refreshToken = opts.refreshToken;
    user.refresh_token = undefined;
  }
  if (opts.expiresIn && opts.expiresIn > 0) {
    user.tokenExpiresAt = Math.floor(Date.now() / 1000) + opts.expiresIn;
    user.token_expires_at = undefined;
  }
  // Clear legacy GraphQL login token once OAuth is stored
  user.token = null;
  writeRailwayConfig({ ...config, user }, home);
}

export function sessionAccessToken(
  config: RailwayConfigFile = readRailwayConfig(),
): string | null {
  const user = config.user;
  if (!user) return null;

  const access =
    user.accessToken?.trim() || user.access_token?.trim() || null;
  if (access) {
    const exp = user.tokenExpiresAt ?? user.token_expires_at ?? null;
    // Still usable if no expiry recorded, or more than 60s left
    if (!exp || exp > Math.floor(Date.now() / 1000) + 60) {
      return access;
    }
  }

  return user.token?.trim() || null;
}
