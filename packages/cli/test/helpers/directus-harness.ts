import { spawnSync } from "node:child_process";
import path from "node:path";
import { cliPackageRoot } from "./install-harness.js";

export type DirectusE2ETarget = {
  /** Major version label used in logs / env (`11` | `12`). */
  major: 11 | 12;
  url: string;
  /** Compose profile required (undefined = default Directus 12 service). */
  profile?: "v11";
};

export const DIRECTUS_E2E_TARGETS: Record<11 | 12, DirectusE2ETarget> = {
  // Prefer IPv4 — `localhost` → ::1 is flaky with undici ("other side closed").
  12: { major: 12, url: "http://127.0.0.1:8010" },
  11: { major: 11, url: "http://127.0.0.1:8011", profile: "v11" },
};

export const DIRECTUS_URL =
  process.env.DIRECTUS_URL?.replace(/\/$/, "") ||
  DIRECTUS_E2E_TARGETS[12].url;
export const DIRECTUS_ADMIN_EMAIL =
  process.env.DIRECTUS_ADMIN_EMAIL || "admin@example.com";
export const DIRECTUS_ADMIN_PASSWORD =
  process.env.DIRECTUS_ADMIN_PASSWORD || "dkit-admin";
/** Deterministic static token bootstrapped onto the admin user for e2e. */
export const DIRECTUS_STATIC_TOKEN =
  process.env.DIRECTUS_TOKEN || "dkit-e2e-static-token";
/** Expected major when the runner pins a version (`DKIT_E2E_DIRECTUS_MAJOR`). */
export const DIRECTUS_E2E_MAJOR = process.env.DKIT_E2E_DIRECTUS_MAJOR
  ? (Number(process.env.DKIT_E2E_DIRECTUS_MAJOR) as 11 | 12)
  : undefined;

export function isDirectusE2EEnabled(): boolean {
  return process.env.DKIT_E2E_DIRECTUS === "1";
}

/** Parse `DKIT_E2E_DIRECTUS_VERSIONS=12,11` (default both). */
export function parseDirectusE2EVersions(
  raw = process.env.DKIT_E2E_DIRECTUS_VERSIONS || "12,11",
): Array<11 | 12> {
  const parts = raw
    .split(/[,\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out: Array<11 | 12> = [];
  for (const p of parts) {
    if (p === "11" || p === "12") {
      const n = Number(p) as 11 | 12;
      if (!out.includes(n)) out.push(n);
      continue;
    }
    throw new Error(
      `Unknown Directus e2e version "${p}". Use 11 and/or 12 (e.g. DKIT_E2E_DIRECTUS_VERSIONS=12,11).`,
    );
  }
  if (!out.length) {
    throw new Error("DKIT_E2E_DIRECTUS_VERSIONS resolved to an empty list");
  }
  return out;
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
 * @param majors which Directus majors to start (12 = default service, 11 = profile v11)
 */
export function resetDirectusCompose(
  majors: Array<11 | 12> = [12, 11],
): void {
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
  const args = ["compose", "-f", compose];
  if (majors.includes(11)) args.push("--profile", "v11");
  args.push("up", "-d");
  // Always start default services; profile adds directus11 when requested.
  const up = spawnSync("docker", args, { cwd: root, encoding: "utf8" });
  if (up.status !== 0) {
    throw new Error(`docker compose up failed:\n${up.stderr}\n${up.stdout}`);
  }
}

/** Ensure compose services for the given majors are up (no volume wipe). */
export function ensureDirectusComposeUp(majors: Array<11 | 12>): void {
  const root = monorepoRoot();
  const compose = path.join(root, "docker/directus/compose.yaml");
  const args = ["compose", "-f", compose];
  if (majors.includes(11)) args.push("--profile", "v11");
  args.push("up", "-d");
  const up = spawnSync("docker", args, { cwd: root, encoding: "utf8" });
  if (up.status !== 0) {
    throw new Error(`docker compose up failed:\n${up.stderr}\n${up.stdout}`);
  }
}

/** Best-effort version string from /server/info (may need auth on some builds). */
export async function fetchDirectusVersionHint(
  url = DIRECTUS_URL,
  token = DIRECTUS_STATIC_TOKEN,
): Promise<string | null> {
  for (const headers of [
    { Authorization: `Bearer ${token}`, Accept: "application/json" },
    { Accept: "application/json" },
  ] as HeadersInit[]) {
    try {
      const res = await fetch(`${url}/server/info`, { headers });
      if (!res.ok) continue;
      const body = (await res.json()) as Record<string, unknown>;
      const data = (body.data ?? body) as Record<string, unknown>;
      for (const c of [
        data.version,
        body.version,
        typeof data.directus === "string"
          ? data.directus
          : (data.directus as { version?: string } | undefined)?.version,
      ]) {
        if (typeof c === "string" && /^\d+\.\d+/.test(c)) return c;
      }
    } catch {
      // try next
    }
  }
  return null;
}
