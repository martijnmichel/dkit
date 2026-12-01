#!/usr/bin/env node
/**
 * Local premium stack: stripe listen → Next www (API + docs).
 *
 * Usage: pnpm dev:www
 * Site only (no Stripe): pnpm dev:www:only
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const wwwEnvPath = path.join(root, "apps/www/.env.local");
const legacyEnvPath = path.join(root, "apps/registry-api/.env");
const premiumDistIndex = path.join(
  root,
  "packages/registry-premium/dist/registry.premium.json",
);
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

const envFile = fs.existsSync(wwwEnvPath)
  ? wwwEnvPath
  : fs.existsSync(legacyEnvPath)
    ? legacyEnvPath
    : null;

if (!envFile) {
  fail(
    `Missing apps/www/.env.local. Copy from apps/www/.env.example and set Kurbo Stripe test keys.`,
  );
}

const baseEnv = loadDotEnv(envFile);
for (const key of ["STRIPE_SECRET_KEY", "STRIPE_PRICE_PAGE_BUILDER"]) {
  if (!baseEnv[key]) fail(`${key} missing in ${path.relative(root, envFile)}`);
}

{
  const check = spawn("stripe", ["--version"], { stdio: "ignore" });
  const ok = await new Promise((resolve) => {
    check.on("error", () => resolve(false));
    check.on("exit", (code) => resolve(code === 0));
  });
  if (!ok) {
    fail("stripe CLI not found. Install: https://stripe.com/docs/stripe-cli");
  }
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
      code === 0 ? resolve() : reject(new Error(`premium pack failed (${code})`)),
    );
  });
}

const wwwUrl = baseEnv.PUBLIC_WWW_URL || "http://localhost:3000";
const webhookPath = "localhost:3000/api/registry/v1/webhook";

log(`starting stripe listen → ${webhookPath}`);
const stripe = spawn(
  "stripe",
  ["listen", "--forward-to", webhookPath],
  {
    cwd: root,
    env: process.env,
    stdio: ["ignore", "pipe", "pipe"],
  },
);
children.push({ label: "stripe", child: stripe });

let webhookSecret = "";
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

log("starting www (docs + /api registry)");
spawnProc("www", "pnpm", ["--filter", "@dkit/www", "dev"], {
  ...baseEnv,
  STRIPE_WEBHOOK_SECRET: webhookSecret,
  PUBLIC_WWW_URL: wwwUrl,
  NEXT_PUBLIC_DKIT_REGISTRY_API: `${wwwUrl.replace(/\/$/, "")}/api`,
});

log(`open ${wwwUrl.replace(/\/$/, "")}/docs/modules/page-builder/`);
log(`CLI: DKIT_REGISTRY_API=${wwwUrl.replace(/\/$/, "")}/api dkit login`);
