import { createHash, randomBytes } from "node:crypto";
import {
  railwayApi,
  railwayMeWorkspaces,
} from "@dkit/provision";
import { publicWwwUrl } from "@/lib/registry/stripe";

export const RAILWAY_OAUTH_COOKIE = "dkit_railway_oauth";
export const RAILWAY_OAUTH_STATE_COOKIE = "dkit_railway_oauth_state";

const AUTH_URL = "https://backboard.railway.com/oauth/auth";
const TOKEN_URL = "https://backboard.railway.com/oauth/token";
const SCOPES = [
  "openid",
  "email",
  "profile",
  "offline_access",
  "workspace:member",
].join(" ");

export type RailwayOAuthTokens = {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  scope?: string;
  workspaceName?: string;
};

export function railwayOAuthConfigured(): boolean {
  return Boolean(
    process.env.RAILWAY_OAUTH_CLIENT_ID?.trim() &&
      process.env.RAILWAY_OAUTH_CLIENT_SECRET?.trim(),
  );
}

export function railwayOAuthRedirectUri(): string {
  const fromEnv = process.env.RAILWAY_OAUTH_REDIRECT_URI?.trim();
  if (fromEnv) return fromEnv;
  return `${publicWwwUrl()}/api/create/railway/callback`;
}

export function createPkcePair(): {
  verifier: string;
  challenge: string;
  state: string;
} {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const state = randomBytes(16).toString("base64url");
  return { verifier, challenge, state };
}

export function buildRailwayAuthorizeUrl(opts: {
  state: string;
  codeChallenge: string;
}): string {
  const clientId = process.env.RAILWAY_OAUTH_CLIENT_ID?.trim();
  if (!clientId) throw new Error("RAILWAY_OAUTH_CLIENT_ID is not set");
  const url = new URL(AUTH_URL);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", railwayOAuthRedirectUri());
  url.searchParams.set("scope", SCOPES);
  url.searchParams.set("state", opts.state);
  url.searchParams.set("code_challenge", opts.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("prompt", "consent");
  return url.toString();
}

export async function exchangeRailwayCode(opts: {
  code: string;
  codeVerifier: string;
}): Promise<RailwayOAuthTokens> {
  const clientId = process.env.RAILWAY_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.RAILWAY_OAUTH_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error("Railway OAuth is not configured");
  }
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code: opts.code,
    redirect_uri: railwayOAuthRedirectUri(),
    code_verifier: opts.codeVerifier,
  });
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
    error?: string;
    error_description?: string;
  };
  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description || data.error || `Token exchange failed (${res.status})`,
    );
  }
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
    scope: data.scope,
  };
}

export async function refreshRailwayAccessToken(
  refreshToken: string,
): Promise<RailwayOAuthTokens> {
  const clientId = process.env.RAILWAY_OAUTH_CLIENT_ID?.trim();
  const clientSecret = process.env.RAILWAY_OAUTH_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error("Railway OAuth is not configured");
  }
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
    error?: string;
    error_description?: string;
  };
  if (!res.ok || !data.access_token) {
    throw new Error(
      data.error_description || data.error || `Refresh failed (${res.status})`,
    );
  }
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? refreshToken,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
    scope: data.scope,
  };
}

/** Ensure the granted scope can list/act on workspaces (when scope is known). */
export function assertRailwayWorkspaceScope(scope: string | undefined): void {
  if (!scope?.trim()) return; // rely on live me.workspaces probe
  const parts = new Set(scope.split(/\s+/).filter(Boolean));
  const hasWorkspace = [...parts].some((s) => s.startsWith("workspace:"));
  if (!hasWorkspace) {
    throw new Error(
      "Railway did not grant workspace access. Reconnect and select a workspace on the consent screen.",
    );
  }
  if (!parts.has("email") || !parts.has("profile")) {
    throw new Error(
      "Railway workspace access requires email and profile scopes. Reconnect Railway.",
    );
  }
}

/**
 * Verify the token can list workspaces (required for /create deploy).
 * Throws on Not Authorized / empty — do not treat Connect as success otherwise.
 */
export async function enrichWithWorkspace(
  tokens: RailwayOAuthTokens,
): Promise<RailwayOAuthTokens> {
  assertRailwayWorkspaceScope(tokens.scope);
  try {
    const client = railwayApi(tokens.accessToken);
    const workspaces = await railwayMeWorkspaces(client);
    if (!workspaces.length) {
      throw new Error(
        "No Railway workspace shared with dkit. Reconnect and select a workspace on the consent screen.",
      );
    }
    return {
      ...tokens,
      workspaceName: workspaces[0]?.name ?? undefined,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/not authorized/i.test(msg)) {
      throw new Error(
        "Railway returned Not Authorized listing workspaces. Reconnect and select a workspace (needs workspace:member + email + profile).",
      );
    }
    throw e instanceof Error ? e : new Error(msg);
  }
}

export function serializeOAuthCookie(tokens: RailwayOAuthTokens): string {
  return Buffer.from(JSON.stringify(tokens), "utf8").toString("base64url");
}

export function parseOAuthCookie(raw: string | undefined): RailwayOAuthTokens | null {
  if (!raw) return null;
  try {
    const json = Buffer.from(raw, "base64url").toString("utf8");
    const data = JSON.parse(json) as RailwayOAuthTokens;
    if (!data.accessToken || !data.expiresAt) return null;
    return data;
  } catch {
    return null;
  }
}

/**
 * Refresh if expiring within 5 minutes, then verify workspace access.
 * Always re-checks `me.workspaces` so a broken Connect cannot reach Deploy.
 */
export async function ensureFreshRailwayToken(
  tokens: RailwayOAuthTokens,
): Promise<RailwayOAuthTokens> {
  let next = tokens;
  if (tokens.expiresAt <= Date.now() + 5 * 60_000) {
    if (!tokens.refreshToken) {
      throw new Error("Railway session expired — Connect Railway again");
    }
    next = await refreshRailwayAccessToken(tokens.refreshToken);
    if (!next.scope) next = { ...next, scope: tokens.scope };
  }
  return enrichWithWorkspace(next);
}

export type OAuthStatePayload = {
  state: string;
  verifier: string;
};

export function serializeStateCookie(payload: OAuthStatePayload): string {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

export function parseStateCookie(raw: string | undefined): OAuthStatePayload | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(
      Buffer.from(raw, "base64url").toString("utf8"),
    ) as OAuthStatePayload;
    if (!data.state || !data.verifier) return null;
    return data;
  } catch {
    return null;
  }
}
