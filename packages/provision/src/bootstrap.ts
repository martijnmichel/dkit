import { randomSecret } from "./crypto.js";
import {
  isRailwayApplicationNotFound,
  looksLikeDirectusJson,
} from "./healthy.js";
import type { DirectusCredentials } from "./types.js";

export type BootstrapDirectusOpts = {
  url: string;
  adminEmail: string;
  adminPassword: string;
  /** Fixed token for tests; otherwise generated. */
  staticToken?: string;
  /** Retry while Railway edge / Directus boot (default 5 min). */
  timeoutMs?: number;
  intervalMs?: number;
};

/**
 * Login with admin email/password and set a static token on that user.
 * Retries through Railway "Application not found" and brief boot races.
 */
export async function bootstrapDirectus(
  opts: BootstrapDirectusOpts,
): Promise<DirectusCredentials> {
  const base = opts.url.replace(/\/$/, "");
  const token = opts.staticToken?.trim() || randomSecret(32);
  const timeoutMs = opts.timeoutMs ?? 5 * 60_000;
  const intervalMs = opts.intervalMs ?? 4_000;
  const deadline = Date.now() + timeoutMs;
  let lastErr = "not started";

  while (Date.now() < deadline) {
    try {
      return await bootstrapOnce({
        base,
        token,
        adminEmail: opts.adminEmail,
        adminPassword: opts.adminPassword,
      });
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e);
      if (!isTransientBootstrapError(lastErr)) {
        throw e instanceof Error ? e : new Error(lastErr);
      }
      await sleep(intervalMs);
    }
  }

  throw new Error(
    `Directus admin bootstrap failed at ${base} within ${timeoutMs}ms (${lastErr})`,
  );
}

function isTransientBootstrapError(message: string): boolean {
  return (
    isRailwayApplicationNotFound(message) ||
    /Application not found/i.test(message) ||
    /Expected JSON/i.test(message) ||
    /fetch failed/i.test(message) ||
    /ECONNREFUSED|ETIMEDOUT|ENOTFOUND|socket/i.test(message) ||
    /HTTP 502|HTTP 503|HTTP 504/i.test(message) ||
    /still booting|not ready/i.test(message)
  );
}

async function bootstrapOnce(opts: {
  base: string;
  token: string;
  adminEmail: string;
  adminPassword: string;
}): Promise<DirectusCredentials> {
  let access = await tryAdminLogin(opts);
  if (!access) {
    // Blank Railway template often boots into /admin/setup with no ADMIN_* —
    // complete that via API, then login.
    await tryServerSetup(opts);
    access = await tryAdminLogin(opts);
  }
  if (!access) {
    throw new Error(
      `Directus admin login failed after setup for ${opts.adminEmail}`,
    );
  }

  const me = await fetchJson<{ data?: { id?: string; email?: string } }>(
    `${opts.base}/users/me?fields=id,email`,
    { headers: { Authorization: `Bearer ${access}` } },
  );
  const userId = me.data?.id;
  if (!userId) {
    throw new Error(`Could not read Directus admin user: ${JSON.stringify(me)}`);
  }

  const patch = await fetch(`${opts.base}/users/${userId}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${access}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ token: opts.token }),
  });
  if (!patch.ok) {
    const body = await patch.text().catch(() => "");
    if (isRailwayApplicationNotFound(body)) {
      throw new Error(body);
    }
    throw new Error(
      `Failed to set Directus static token: HTTP ${patch.status} ${body}`,
    );
  }

  const check = await fetch(`${opts.base}/users/me?fields=id,email`, {
    headers: { Authorization: `Bearer ${opts.token}` },
  });
  if (!check.ok) {
    const body = await check.text().catch(() => "");
    if (isRailwayApplicationNotFound(body)) {
      throw new Error(body);
    }
    throw new Error(
      `Static token verification failed: HTTP ${check.status}`,
    );
  }

  return {
    url: opts.base,
    token: opts.token,
    adminEmail: opts.adminEmail,
    adminPassword: opts.adminPassword,
  };
}

async function tryAdminLogin(opts: {
  base: string;
  adminEmail: string;
  adminPassword: string;
}): Promise<string | null> {
  const login = await fetchJson<{
    data?: { access_token?: string };
    errors?: Array<{ message?: string; extensions?: { code?: string } }>;
  }>(`${opts.base}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: opts.adminEmail,
      password: opts.adminPassword,
    }),
  });
  return login.data?.access_token ?? null;
}

/**
 * Complete Directus /admin/setup when the instance has no admin yet.
 * @see POST /server/setup (Directus ≥11 setup flow)
 */
async function tryServerSetup(opts: {
  base: string;
  adminEmail: string;
  adminPassword: string;
}): Promise<void> {
  const res = await fetch(`${opts.base}/server/setup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      admin: {
        email: opts.adminEmail,
        password: opts.adminPassword,
        first_name: "Admin",
        last_name: "User",
      },
    }),
  });
  const text = await res.text();
  if (isRailwayApplicationNotFound(text)) {
    throw new Error(text);
  }
  // Already set up → 403 Forbidden; treat as ok and fall through to login
  if (res.status === 403) return;
  if (!res.ok) {
    // Older Directus without /server/setup
    if (res.status === 404) {
      throw new Error(
        `Directus has no admin user and no /server/setup endpoint. Set ADMIN_EMAIL/ADMIN_PASSWORD on the service and redeploy, or finish ${opts.base}/admin/setup in the browser.`,
      );
    }
    throw new Error(
      `Directus /server/setup failed: HTTP ${res.status} ${text.slice(0, 200)}`,
    );
  }
}

async function fetchJson<T>(
  url: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(url, init);
  const text = await res.text();
  if (isRailwayApplicationNotFound(text)) {
    throw new Error(text);
  }
  if (!looksLikeDirectusJson(text) && !res.ok) {
    throw new Error(
      `Expected JSON from ${url}: HTTP ${res.status} ${text.slice(0, 200)}`,
    );
  }
  let json: T;
  try {
    json = JSON.parse(text) as T;
  } catch {
    throw new Error(
      `Expected JSON from ${url}: HTTP ${res.status} ${text.slice(0, 200)}`,
    );
  }
  return json;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
