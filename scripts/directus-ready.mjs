#!/usr/bin/env node
/**
 * After `directus:up` / `directus:reset`: wait until Directus accepts admin login,
 * stamp a deterministic static token, print credentials, and serve a one-shot
 * auto-login page (Studio needs a session cookie — a bare /admin URL won't).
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

function loginPageHtml(directusUrl) {
  const email = JSON.stringify(ADMIN_EMAIL);
  const password = JSON.stringify(ADMIN_PASSWORD);
  const target = JSON.stringify(`${directusUrl}/admin`);
  const loginUrl = JSON.stringify(`${directusUrl}/auth/login`);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>dkit · Directus login</title>
  <style>
    body { font: 14px/1.4 system-ui, sans-serif; padding: 2rem; color: #111; }
    .err { color: #b00020; white-space: pre-wrap; }
  </style>
</head>
<body>
  <p>Signing in to Directus…</p>
  <pre class="err" id="err" hidden></pre>
  <script>
    (async () => {
      try {
        const res = await fetch(${loginUrl}, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            email: ${email},
            password: ${password},
            mode: "session",
          }),
        });
        if (!res.ok) {
          const text = await res.text();
          throw new Error("Login failed HTTP " + res.status + ": " + text);
        }
        location.replace(${target});
      } catch (e) {
        const el = document.getElementById("err");
        el.hidden = false;
        el.textContent = String(e && e.message ? e.message : e);
      }
    })();
  </script>
</body>
</html>`;
}

/** Serve a one-shot page that session-logs into Directus, then exits. */
function serveAutoLogin(directusUrl) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      server.close();
      resolve();
    };

    const server = http.createServer((req, res) => {
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(loginPageHtml(directusUrl));
      // Keep listening briefly so the page's session login can finish.
      setTimeout(done, 4000);
    });
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      const link = `http://127.0.0.1:${port}/`;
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
      // Don't hang forever if nobody opens the link.
      setTimeout(done, 15_000);
    });
  });
}

const urls = parseUrls();

for (const url of urls) {
  console.log(`→ Waiting for Directus at ${url}…`);
  await waitForDirectus(url);
  await ensureStaticAdminToken(url);
  console.log(`→ Ready ${url}`);
  console.log(`  Login:       ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
  console.log(`  Static token: ${STATIC_TOKEN}`);
  console.log(`  Admin:       ${url}/admin`);
  if (OPEN) {
    await serveAutoLogin(url);
  } else {
    console.log("  Auto-login:  skipped (DKIT_DIRECTUS_OPEN=0)");
  }
}
