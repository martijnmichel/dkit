#!/usr/bin/env node
/**
 * Local www stack: optional Stripe listen + Next www (API + docs).
 *
 * Starts a Cloudflare quick tunnel so Sandpack (remote iframe) can load
 * `/preview/*` seed images from this machine via HTTPS.
 *
 * Usage:
 *   pnpm dev:www              # stripe + www + preview tunnel
 *   pnpm dev:www:only         # www + preview tunnel (no Stripe)
 *
 * Opt out of tunnel: DKIT_SKIP_PREVIEW_TUNNEL=1
 * Or set NEXT_PUBLIC_PREVIEW_ORIGIN in apps/www/.env.local yourself.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const wwwEnvPath = path.join(root, "apps/www/.env.local");
const premiumDistIndex = path.join(
  root,
  "packages/registry-premium/dist/registry.premium.json",
);
const wwwOnly = process.env.DKIT_WWW_ONLY === "1";
const skipTunnel = process.env.DKIT_SKIP_PREVIEW_TUNNEL === "1";
const children = [];
let shuttingDown = false;

function log(msg) {
  console.log(`[dev:www] ${msg}`);
}

function fail(msg) {
  console.error(`[dev:www] ${msg}`);
  process.exit(1);
}

function loadDotEnv(file) {
  if (!fs.existsSync(file)) return {};
  const out = {};
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

function spawnProc(label, command, args, env = {}) {
  const child = spawn(command, args, {
    cwd: root,
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"],
    shell: false,
  });
  children.push({ label, child });
  const prefix = `[${label}]`;
  child.stdout.on("data", (buf) => {
    for (const line of buf.toString().split(/\r?\n/)) {
      if (line) console.log(`${prefix} ${line}`);
    }
  });
  child.stderr.on("data", (buf) => {
    for (const line of buf.toString().split(/\r?\n/)) {
      if (line) console.error(`${prefix} ${line}`);
    }
  });
  child.on("exit", (code, signal) => {
    if (shuttingDown) return;
    log(`${label} exited (code=${code} signal=${signal ?? "—"})`);
    shutdown(code ?? 1);
  });
  return child;
}

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const { child } of children) {
    try {
      child.kill("SIGTERM");
    } catch {
      /* ignore */
    }
  }
  setTimeout(() => process.exit(code), 300).unref();
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

function commandExists(bin) {
  return new Promise((resolve) => {
    const check = spawn(bin, ["--version"], { stdio: "ignore" });
    check.on("error", () => resolve(false));
    check.on("exit", (code) => resolve(code === 0));
  });
}

/**
 * Ephemeral Cloudflare quick tunnel → public HTTPS origin for Sandpack assets.
 * @returns {Promise<string | null>}
 */
async function startPreviewTunnel(localPort) {
  if (skipTunnel) {
    log("preview tunnel skipped (DKIT_SKIP_PREVIEW_TUNNEL=1)");
    return null;
  }
  if (!(await commandExists("cloudflared"))) {
    log(
      "cloudflared not found — Sandpack images use dkit.run. Install: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/",
    );
    return null;
  }

  // Ignore ~/.cloudflared/config.yml — named tunnels often end in http_status:404
  // and would hijack the quick tunnel hostname.
  const emptyConfig = process.platform === "win32" ? "NUL" : "/dev/null";
  log(`starting preview tunnel → http://127.0.0.1:${localPort}`);
  const child = spawn(
    "cloudflared",
    [
      "tunnel",
      "--config",
      emptyConfig,
      "--url",
      `http://127.0.0.1:${localPort}`,
    ],
    {
      cwd: root,
      // Drop CF credential env so a named tunnel isn't forced in.
      env: Object.fromEntries(
        Object.entries(process.env).filter(
          ([k]) => !/^TUNNEL_|^CLOUDFLARE_/i.test(k),
        ),
      ),
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  children.push({ label: "tunnel", child });

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      log(
        "timed out waiting for cloudflared URL — Sandpack images will use dkit.run",
      );
      resolve(null);
    }, 30_000);

    const onLine = (line) => {
      if (line) console.error(`[tunnel] ${line}`);
      const match = line.match(
        /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i,
      );
      if (match) {
        clearTimeout(timer);
        const url = match[0].replace(/\/$/, "");
        log(`preview tunnel ready: ${url}`);
        resolve(url);
      }
    };

    const onData = (buf) => {
      for (const line of buf.toString().split(/\r?\n/)) onLine(line);
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.on("error", () => {
      clearTimeout(timer);
      resolve(null);
    });
    child.on("exit", (code) => {
      if (shuttingDown) return;
      clearTimeout(timer);
      log(`tunnel exited early (${code}) — Sandpack images will use dkit.run`);
      resolve(null);
    });
  });
}

function syncPreviewAssets() {
  const sync = path.join(root, "apps/www/scripts/sync-registry.mjs");
  if (!fs.existsSync(sync)) return;
  log("syncing registry → public/r + public/preview");
  const child = spawn("node", [sync], { cwd: root, stdio: "inherit" });
  return new Promise((resolve, reject) => {
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`sync-registry failed (${code})`)),
    );
  });
}

if (!fs.existsSync(wwwEnvPath)) {
  fail(
    `Missing apps/www/.env.local. Copy from apps/www/.env.example and set Kurbo Stripe test keys.`,
  );
}

const baseEnv = loadDotEnv(wwwEnvPath);

if (!wwwOnly) {
  // Price ids live in apps/www/lib/registry/stripe.ts — only the secret key is env.
  if (!baseEnv.STRIPE_SECRET_KEY) {
    fail("STRIPE_SECRET_KEY missing in apps/www/.env.local");
  }

  if (!(await commandExists("stripe"))) {
    fail("stripe CLI not found. Install: https://stripe.com/docs/stripe-cli");
  }

  if (!fs.existsSync(premiumDistIndex)) {
    log("packing premium tarballs…");
    const pack = spawn(
      "pnpm",
      ["--dir", "packages/registry-premium", "pack:items"],
      { cwd: root, stdio: "inherit" },
    );
    await new Promise((resolve, reject) => {
      pack.on("exit", (code) =>
        code === 0
          ? resolve()
          : reject(new Error(`premium pack failed (${code})`)),
      );
    });
  }
}

try {
  await syncPreviewAssets();
} catch (err) {
  fail(err instanceof Error ? err.message : String(err));
}

const wwwUrl = baseEnv.PUBLIC_WWW_URL || "http://localhost:3000";
const localPort = (() => {
  try {
    return new URL(wwwUrl).port || "3000";
  } catch {
    return "3000";
  }
})();

let previewOrigin =
  baseEnv.NEXT_PUBLIC_PREVIEW_ORIGIN?.replace(/\/$/, "") || "";
if (/localhost|127\.0\.0\.1/i.test(previewOrigin)) {
  log(
    "ignoring localhost NEXT_PUBLIC_PREVIEW_ORIGIN (Sandpack cannot fetch private network)",
  );
  previewOrigin = "";
}

if (!previewOrigin) {
  previewOrigin = (await startPreviewTunnel(localPort)) || "";
}

let webhookSecret = "";
if (!wwwOnly) {
  const webhookPath = `localhost:${localPort}/api/registry/v1/webhook`;
  log(`starting stripe listen → ${webhookPath}`);
  const stripe = spawn(
    "stripe",
    [
      "listen",
      "--events",
      "checkout.session.completed",
      "--forward-to",
      webhookPath,
    ],
    {
      cwd: root,
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  children.push({ label: "stripe", child: stripe });

  const secretPromise = new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        new Error(
          "Timed out waiting for stripe listen webhook secret (is `stripe login` done?)",
        ),
      );
    }, 45_000);

    const onData = (buf) => {
      const text = buf.toString();
      for (const line of text.split(/\r?\n/)) {
        if (line) console.error(`[stripe] ${line}`);
        const match = line.match(/whsec_[A-Za-z0-9]+/);
        if (match && !webhookSecret) {
          webhookSecret = match[0];
          clearTimeout(timer);
          resolve(webhookSecret);
        }
      }
    };
    stripe.stdout.on("data", onData);
    stripe.stderr.on("data", onData);
    stripe.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    stripe.on("exit", (code) => {
      if (!webhookSecret) {
        clearTimeout(timer);
        reject(new Error(`stripe listen exited early (${code})`));
      }
    });
  });

  try {
    await secretPromise;
  } catch (err) {
    fail(err instanceof Error ? err.message : String(err));
  }
}

const wwwEnv = {
  ...baseEnv,
  PUBLIC_WWW_URL: wwwUrl,
  NEXT_PUBLIC_DKIT_REGISTRY_API: `${wwwUrl.replace(/\/$/, "")}/api`,
};
if (webhookSecret) wwwEnv.STRIPE_WEBHOOK_SECRET = webhookSecret;
if (previewOrigin) {
  wwwEnv.NEXT_PUBLIC_PREVIEW_ORIGIN = previewOrigin;
  log(`Sandpack preview assets → ${previewOrigin}/preview/…`);
} else {
  log("Sandpack preview assets → https://dkit.run/preview/…");
}

log("starting www (docs + /api registry + inline recipe morph)");
spawnProc("www", "pnpm", ["--filter", "@dkit/www", "dev"], wwwEnv);

log(`open ${wwwUrl.replace(/\/$/, "")}/create/`);
if (!wwwOnly) {
  log(`CLI: DKIT_REGISTRY_API=${wwwUrl.replace(/\/$/, "")}/api dkit login`);
}
