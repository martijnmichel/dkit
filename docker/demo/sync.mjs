#!/usr/bin/env node
/**
 * Wait for a recipe CMS, stamp a static admin token, apply pending schema/seed.
 *
 * Env:
 *   DIRECTUS_URL          — CMS origin (in-compose: http://demo-<id>-cms:8055)
 *   DIRECTUS_ADMIN_EMAIL  — default admin@example.com
 *   DIRECTUS_ADMIN_PASSWORD
 *   DIRECTUS_TOKEN        — static token to stamp (required)
 *   DKIT_SITE_ROOT        — path to assembled recipe Next app (default /app/site)
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ADMIN_EMAIL = process.env.DIRECTUS_ADMIN_EMAIL || "admin@example.com";
const ADMIN_PASSWORD = process.env.DIRECTUS_ADMIN_PASSWORD || "dkit-admin";
const STATIC_TOKEN = process.env.DIRECTUS_TOKEN;
const DIRECTUS_URL = (process.env.DIRECTUS_URL || "").replace(/\/$/, "");
const SITE_ROOT = process.env.DKIT_SITE_ROOT || "/app/site";

const root =
  process.env.DKIT_MONOREPO_ROOT ||
  (path.basename(path.dirname(fileURLToPath(import.meta.url))) === "demo"
    ? path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
    : "/app");
const cliBin = path.join(root, "packages/cli/dist/bin.js");

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForDirectus(url, timeoutMs = 180_000) {
  const start = Date.now();
  let last = "not started";
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/server/health`);
      if (res.ok || res.status === 200) return;
      // older Directus may lack /server/health — try login
      const login = await fetch(`${url}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
      });
      if (login.ok) return;
      last = `HTTP ${res.status}/${login.status}`;
    } catch (e) {
      last = e instanceof Error ? e.message : String(e);
    }
    await sleep(2000);
  }
  throw new Error(`Directus not ready at ${url} (${last})`);
}

async function ensureStaticAdminToken(url) {
  const login = await fetch(`${url}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }),
  }).then((r) => r.json());

  const access = login?.data?.access_token;
  if (!access) {
    throw new Error(`Directus login failed: ${JSON.stringify(login)}`);
  }

  const me = await fetch(`${url}/users/me`, {
    headers: { Authorization: `Bearer ${access}` },
  }).then((r) => r.json());
  const userId = me?.data?.id;
  if (!userId) throw new Error(`users/me failed: ${JSON.stringify(me)}`);

  const patch = await fetch(`${url}/users/${userId}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${access}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ token: STATIC_TOKEN }),
  });
  if (!patch.ok) {
    const body = await patch.text();
    throw new Error(`Failed to set static token: HTTP ${patch.status} ${body}`);
  }
}

function runContinue() {
  const res = spawnSync(
    process.execPath,
    [
      cliBin,
      "create",
      "--continue",
      "--yes",
      "--url",
      DIRECTUS_URL,
      "--token",
      STATIC_TOKEN,
      "--seed",
    ],
    {
      cwd: SITE_ROOT,
      stdio: "inherit",
      env: {
        ...process.env,
        DKIT_ALLOW_LOCAL_PREMIUM: "1",
        DIRECTUS_URL,
        DIRECTUS_TOKEN: STATIC_TOKEN,
      },
    },
  );
  if (res.status !== 0) {
    throw new Error(`dkit create --continue exited ${res.status ?? "unknown"}`);
  }
}

async function main() {
  if (!DIRECTUS_URL) throw new Error("DIRECTUS_URL is required");
  if (!STATIC_TOKEN) throw new Error("DIRECTUS_TOKEN is required");

  console.log(`[demo-sync] waiting for ${DIRECTUS_URL}`);
  await waitForDirectus(DIRECTUS_URL);
  console.log(`[demo-sync] stamping admin token`);
  await ensureStaticAdminToken(DIRECTUS_URL);
  console.log(`[demo-sync] applying schema/seed in ${SITE_ROOT}`);
  runContinue();
  console.log(`[demo-sync] done`);
}

main().catch((err) => {
  console.error("[demo-sync]", err);
  process.exit(1);
});
