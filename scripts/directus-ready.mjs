#!/usr/bin/env node
/**
 * After `directus:up` / `directus:reset`: wait until Directus accepts admin login,
 * stamp a deterministic static token, print credentials, and open a one-shot
 * auto-login URL.
 *
 * Studio auth is cookie-based. A page on another host (e.g. 127.0.0.1) cannot
 * plant a cookie for localhost:8010 via fetch. Instead we serve a tiny helper
 * on *localhost*, log in server-side, and 302 to /admin while forwarding the
 * session Set-Cookie (host-only cookies are shared across ports on localhost).
 *
 * Env:
 *   DIRECTUS_URL / DIRECTUS_ADMIN_EMAIL / DIRECTUS_ADMIN_PASSWORD / DIRECTUS_TOKEN
 *   DKIT_DIRECTUS_READY_URLS — comma-separated URLs (default: :8010 only)
 *   DKIT_DIRECTUS_OPEN=0 — skip opening the auto-login link in the browser
 */
import http from "node:http";
import { spawn } from "node:child_process";

const ADMIN_EMAIL = process.env.DIRECTUS_ADMIN_EMAIL || "admin@example.com";
const ADMIN_PASSWORD = process.env.DIRECTUS_ADMIN_PASSWORD || "dkit-admin";
const STATIC_TOKEN = process.env.DIRECTUS_TOKEN || "dkit-dev-static-token";
const OPEN = process.env.DKIT_DIRECTUS_OPEN !== "0";

const DEFAULT_URLS = ["http://localhost:8010"];

function parseUrls() {
  const raw =
    process.env.DKIT_DIRECTUS_READY_URLS ||
    process.env.DIRECTUS_URL ||
    DEFAULT_URLS.join(",");
  return raw
    .split(/[,\s]+/)
    .map((s) => s.replace(/\/$/, "").trim())
    .filter(Boolean);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForDirectus(url, timeoutMs = 120_000) {
  const start = Date.now();
  let lastErr = "not started";
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: ADMIN_EMAIL,
          password: ADMIN_PASSWORD,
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

async function ensureStaticAdminToken(url) {
  const login = await fetch(`${url}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
    }),
  }).then((r) => r.json());

  const access = login?.data?.access_token;
  if (!access) {
    throw new Error(`Directus login failed: ${JSON.stringify(login)}`);
  }

  const me = await fetch(`${url}/users/me`, {
    headers: { Authorization: `Bearer ${access}` },
  }).then((r) => r.json());
  const id = me?.data?.id;
  if (!id) throw new Error(`Could not read admin user: ${JSON.stringify(me)}`);

  const patch = await fetch(`${url}/users/${id}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${access}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ token: STATIC_TOKEN }),
  });
  if (!patch.ok) {
    throw new Error(`Failed to set static token: HTTP ${patch.status}`);
  }
}

/** Make Directus Set-Cookie safe to re-emit from our localhost helper. */
function rewriteSessionCookie(raw) {
  return raw
    .split(";")
    .map((p) => p.trim())
    .filter((p) => {
      const lower = p.toLowerCase();
      // Host-only (no Domain) so the cookie applies to all localhost ports.
      if (lower.startsWith("domain=")) return false;
      // Helper is http:// — drop Secure if present.
      if (lower === "secure") return false;
      return true;
    })
    .join("; ");
}

async function sessionLoginCookies(directusUrl) {
  const loginRes = await fetch(`${directusUrl}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      mode: "session",
    }),
  });
  if (!loginRes.ok) {
    const text = await loginRes.text();
    throw new Error(`Session login failed HTTP ${loginRes.status}: ${text}`);
  }
  const cookies =
    typeof loginRes.headers.getSetCookie === "function"
      ? loginRes.headers.getSetCookie()
      : [];
  if (!cookies.length) {
    throw new Error(
      "Session login returned no Set-Cookie (is Directus using mode=session?)",
    );
  }
  return cookies.map(rewriteSessionCookie);
}

/**
 * One-shot helper on localhost → set session cookie → 302 to Directus admin.
 * Must bind to `localhost` (same host as PUBLIC_URL), not 127.0.0.1.
 */
function serveAutoLogin(directusUrl) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      server.close();
      resolve();
    };

    const server = http.createServer(async (_req, res) => {
      try {
        const cookies = await sessionLoginCookies(directusUrl);
        res.writeHead(302, {
          Location: `${directusUrl}/admin`,
          "Set-Cookie": cookies,
          "Cache-Control": "no-store",
        });
        res.end();
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
        res.end(`dkit auto-login failed:\n${msg}\n`);
      }
      setTimeout(done, 1500);
    });
    server.once("error", reject);
    server.listen(0, "localhost", () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      const link = `http://localhost:${port}/`;
      console.log(`  Auto-login:  ${link}`);
      const opener =
        process.platform === "darwin"
          ? "open"
          : process.platform === "win32"
            ? "start"
            : "xdg-open";
      try {
        spawn(opener, [link], { stdio: "ignore", detached: true }).unref();
      } catch {
        // Printed link is enough — open it while this process is still waiting.
      }
      setTimeout(done, 15_000);
    });
  });
}

const urls = parseUrls();

for (const url of urls) {
  const host = new URL(url).hostname;
  if (host !== "localhost" && OPEN) {
    console.warn(
      `  Warning: auto-login expects hostname "localhost" (got "${host}"). Cookie forwarding may fail.`,
    );
  }
  console.log(`→ Waiting for Directus at ${url}…`);
  await waitForDirectus(url);
  await ensureStaticAdminToken(url);
  console.log(`→ Ready ${url}`);
  console.log(`  Login:        ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
  console.log(`  Static token: ${STATIC_TOKEN}`);
  console.log(`  Admin:        ${url}/admin`);
  if (OPEN) {
    await serveAutoLogin(url);
  } else {
    console.log("  Auto-login:   skipped (DKIT_DIRECTUS_OPEN=0)");
  }
}
