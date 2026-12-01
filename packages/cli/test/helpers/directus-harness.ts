import { spawnSync } from "node:child_process";
import path from "node:path";
import { cliPackageRoot } from "./install-harness.js";

export const DIRECTUS_URL =
  process.env.DIRECTUS_URL?.replace(/\/$/, "") || "http://localhost:8010";
export const DIRECTUS_ADMIN_EMAIL =
  process.env.DIRECTUS_ADMIN_EMAIL || "admin@example.com";
export const DIRECTUS_ADMIN_PASSWORD =
  process.env.DIRECTUS_ADMIN_PASSWORD || "dkit-admin";
/** Deterministic static token bootstrapped onto the admin user for e2e. */
export const DIRECTUS_STATIC_TOKEN =
  process.env.DIRECTUS_TOKEN || "dkit-e2e-static-token";

export function isDirectusE2EEnabled(): boolean {
  return process.env.DKIT_E2E_DIRECTUS === "1";
}

export function monorepoRoot(): string {
  return path.resolve(cliPackageRoot, "../..");
}

async function sleep(ms: number): Promise<void> {
  await new Promise((r) => setTimeout(r, ms));
}

/** Poll until admin login succeeds (health may be auth-gated on Directus 12). */
export async function waitForDirectus(
  url = DIRECTUS_URL,
  timeoutMs = 120_000,
): Promise<void> {
  const start = Date.now();
  let lastErr = "not started";
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: DIRECTUS_ADMIN_EMAIL,
          password: DIRECTUS_ADMIN_PASSWORD,
        }),
      });
      if (res.ok) return;
      lastErr = `HTTP ${res.status}`;
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e);
    }
    await sleep(1500);
  }
  throw new Error(`Directus not ready at ${url} within ${timeoutMs}ms (${lastErr})`);
}

/** Login as admin and set a known static token on the user. */
export async function ensureStaticAdminToken(
  url = DIRECTUS_URL,
  token = DIRECTUS_STATIC_TOKEN,
): Promise<string> {
  const login = await fetch(`${url}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: DIRECTUS_ADMIN_EMAIL,
      password: DIRECTUS_ADMIN_PASSWORD,
    }),
  }).then((r) => r.json() as Promise<{ data?: { access_token?: string }; errors?: unknown }>);

  const access = login.data?.access_token;
  if (!access) {
    throw new Error(`Directus login failed: ${JSON.stringify(login)}`);
  }

  const me = await fetch(`${url}/users/me`, {
    headers: { Authorization: `Bearer ${access}` },
  }).then((r) => r.json() as Promise<{ data?: { id?: string } }>);
  const id = me.data?.id;
  if (!id) throw new Error(`Could not read admin user: ${JSON.stringify(me)}`);

  const patch = await fetch(`${url}/users/${id}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${access}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ token }),
  });
  if (!patch.ok) {
    throw new Error(`Failed to set static token: HTTP ${patch.status}`);
  }

  const check = await fetch(`${url}/users/me?fields=id,email`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!check.ok) {
    throw new Error(`Static token verification failed: HTTP ${check.status}`);
  }
  return token;
}

export async function listCollectionNames(
  url = DIRECTUS_URL,
  token = DIRECTUS_STATIC_TOKEN,
): Promise<string[]> {
  const res = await fetch(`${url}/collections`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`GET /collections failed: HTTP ${res.status}`);
  }
  const body = (await res.json()) as {
    data?: Array<{ collection?: string }>;
  };
  return (body.data ?? [])
    .map((c) => c.collection)
    .filter((c): c is string => Boolean(c));
}

export async function collectionHasItems(
  collection: string,
  url = DIRECTUS_URL,
  token = DIRECTUS_STATIC_TOKEN,
): Promise<boolean> {
  const res = await fetch(
    `${url}/items/${encodeURIComponent(collection)}?limit=1`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) return false;
  const body = (await res.json()) as { data?: unknown[] };
  return Array.isArray(body.data) && body.data.length > 0;
}

/**
 * Wipe Directus volumes and bring the stack back up.
 * Uses the monorepo compose file (`pnpm directus:reset`).
 */
export function resetDirectusCompose(): void {
  const root = monorepoRoot();
  const compose = path.join(root, "docker/directus/compose.yaml");
  const down = spawnSync(
    "docker",
    ["compose", "-f", compose, "down", "-v"],
    { cwd: root, encoding: "utf8" },
  );
  if (down.status !== 0) {
    throw new Error(`docker compose down failed:\n${down.stderr}\n${down.stdout}`);
  }
  const up = spawnSync(
    "docker",
    ["compose", "-f", compose, "up", "-d"],
    { cwd: root, encoding: "utf8" },
  );
  if (up.status !== 0) {
    throw new Error(`docker compose up failed:\n${up.stderr}\n${up.stdout}`);
  }
}
