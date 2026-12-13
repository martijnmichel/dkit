import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import type { RailwayOAuthTokens } from "@/lib/create/railway-oauth";

/** Short sid cookie — tokens live on disk (OAuth JWTs exceed browser cookie limits). */
export const RAILWAY_OAUTH_SID_COOKIE = "dkit_railway_sid";

const SESSION_TTL_MS = 60 * 60 * 24 * 30;

type StoredSession = RailwayOAuthTokens & {
  id: string;
  updatedAt: number;
};

function sessionsRoot(): string {
  const fromEnv = process.env.DKIT_CREATE_JOBS_DIR?.trim();
  const base = fromEnv
    ? path.dirname(fromEnv)
    : path.join(process.cwd(), ".data");
  return path.join(base, "railway-oauth");
}

function sessionPath(id: string): string {
  return path.join(sessionsRoot(), `${id}.json`);
}

function ensureRoot(): void {
  fs.mkdirSync(sessionsRoot(), { recursive: true });
}

export function createRailwayOAuthSession(tokens: RailwayOAuthTokens): string {
  ensureRoot();
  const id = randomBytes(24).toString("base64url");
  const stored: StoredSession = {
    ...tokens,
    id,
    updatedAt: Date.now(),
  };
  fs.writeFileSync(sessionPath(id), JSON.stringify(stored), "utf8");
  return id;
}

export function readRailwayOAuthSession(
  id: string | undefined,
): RailwayOAuthTokens | null {
  if (!id || !/^[A-Za-z0-9_-]{16,64}$/.test(id)) return null;
  const file = sessionPath(id);
  if (!fs.existsSync(file)) return null;
  try {
    const stored = JSON.parse(fs.readFileSync(file, "utf8")) as StoredSession;
    if (!stored.accessToken || !stored.expiresAt) return null;
    if (Date.now() - (stored.updatedAt || 0) > SESSION_TTL_MS) {
      deleteRailwayOAuthSession(id);
      return null;
    }
    return {
      accessToken: stored.accessToken,
      refreshToken: stored.refreshToken,
      expiresAt: stored.expiresAt,
      scope: stored.scope,
      workspaceName: stored.workspaceName,
    };
  } catch {
    return null;
  }
}

export function writeRailwayOAuthSession(
  id: string,
  tokens: RailwayOAuthTokens,
): void {
  ensureRoot();
  const stored: StoredSession = {
    ...tokens,
    id,
    updatedAt: Date.now(),
  };
  fs.writeFileSync(sessionPath(id), JSON.stringify(stored), "utf8");
}

export function deleteRailwayOAuthSession(id: string | undefined): void {
  if (!id) return;
  try {
    fs.unlinkSync(sessionPath(id));
  } catch {
    /* missing */
  }
}

export function railwaySidCookieOptions(maxAge = SESSION_TTL_MS / 1000) {
  return {
    httpOnly: true as const,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}
