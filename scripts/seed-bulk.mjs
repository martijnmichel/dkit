#!/usr/bin/env node
/**
 * Local helper (not CLI) — push extra Directus items so infinite lists have
 * enough rows to paginate (DEFAULT_PAGE_SIZE = 12).
 *
 *   pnpm seed:bulk blog -n 30
 *   pnpm seed:bulk projects --count 24 --example next
 *   pnpm seed:bulk services -n 24 --example next-intl
 *   pnpm seed:bulk all -n 24
 *
 * Auth: DIRECTUS_URL + DIRECTUS_TOKEN (env or examples/<name>/.env.local).
 * Prefix / multilocales: from examples/<name>/dkit.json unless --prefix / --multilocale.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const MODULES = ["blog", "projects", "services"];

function usage(code = 0) {
  console.log(`Usage: node scripts/seed-bulk.mjs <module|all> [options]

Modules: ${MODULES.join(", ")}, all

Options:
  -n, --count <n>       Items to create per module (default: 24)
  --example <name>      next | next-intl (loads .env.local + dkit.json)
  --prefix <prefix>     Collection prefix (default: from dkit.json or dkit_)
  --multilocale         Write translation rows (default: from dkit.json)
  --locale <code>       Primary locale for translations (default: en-US)
  --url <url>           Directus URL (default: DIRECTUS_URL)
  --token <token>       Static token (default: DIRECTUS_TOKEN)
  -h, --help
`);
  process.exit(code);
}

function parseArgs(argv) {
  const args = {
    module: null,
    count: 24,
    example: null,
    prefix: null,
    multilocale: null,
    locale: "en-US",
    url: null,
    token: null,
  };
  const rest = [...argv];
  while (rest.length) {
    const a = rest.shift();
    if (a === "-h" || a === "--help") usage(0);
    if (a === "-n" || a === "--count") {
      args.count = Number(rest.shift());
      continue;
    }
    if (a === "--example") {
      args.example = rest.shift();
      continue;
    }
    if (a === "--prefix") {
      args.prefix = rest.shift() ?? "";
      continue;
    }
    if (a === "--multilocale") {
      args.multilocale = true;
      continue;
    }
    if (a === "--locale") {
      args.locale = rest.shift();
      continue;
    }
    if (a === "--url") {
      args.url = rest.shift();
      continue;
    }
    if (a === "--token") {
      args.token = rest.shift();
      continue;
    }
    if (a.startsWith("-")) {
      console.error(`Unknown option: ${a}`);
      usage(1);
    }
    if (!args.module) args.module = a;
    else {
      console.error(`Unexpected argument: ${a}`);
      usage(1);
    }
  }
  if (!args.module) usage(1);
  if (args.module !== "all" && !MODULES.includes(args.module)) {
    console.error(`Unknown module: ${args.module}`);
    usage(1);
  }
  if (!Number.isFinite(args.count) || args.count < 1) {
    console.error("--count must be a positive number");
    process.exit(1);
  }
  return args;
}

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return {};
  const out = {};
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i < 0) continue;
    const key = t.slice(0, i).trim();
    let val = t.slice(i + 1).trim();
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

function readDkitJson(example) {
  const file = path.join(root, "examples", example, "dkit.json");
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function resolveConfig(args) {
  const example = args.example ?? "next";
  const envFile = path.join(root, "examples", example, ".env.local");
  const fileEnv = loadEnvFile(envFile);
  const dkit = readDkitJson(example);

  const url =
    args.url ||
    process.env.DIRECTUS_URL ||
    fileEnv.DIRECTUS_URL ||
    "http://localhost:8010";
  const token =
    args.token || process.env.DIRECTUS_TOKEN || fileEnv.DIRECTUS_TOKEN;
  if (!token) {
    console.error(
      "Missing DIRECTUS_TOKEN (env or examples/<example>/.env.local)",
    );
    process.exit(1);
  }

  const prefix =
    args.prefix !== null
      ? args.prefix
      : (dkit?.collectionPrefix ?? "dkit_");
  const multilocale =
    args.multilocale !== null
      ? args.multilocale
      : Boolean(dkit?.multilocale);
  const locale = args.locale || dkit?.defaultLocale || "en-US";

  return { url: url.replace(/\/$/, ""), token, prefix, multilocale, locale, example };
}

function col(prefix, logical) {
  return `${prefix}${logical}`;
}

async function api(cfg, method, pathname, body) {
  const res = await fetch(`${cfg.url}${pathname}`, {
    method,
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    const msg =
      json?.errors?.[0]?.message ||
      json?.message ||
      text ||
      res.statusText;
    throw new Error(`${method} ${pathname} → ${res.status}: ${msg}`);
  }
  return json?.data ?? json;
}

async function firstId(cfg, collection, filter) {
  const qs = new URLSearchParams({
    limit: "1",
    fields: "id",
  });
  if (filter) qs.set("filter", JSON.stringify(filter));
  const rows = await api(cfg, "GET", `/items/${collection}?${qs}`);
  const list = Array.isArray(rows) ? rows : [];
  return list[0]?.id ?? null;
}

function daysAgoIso(n) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString();
}

async function seedBlog(cfg, count) {
  const posts = col(cfg.prefix, "posts");
  const authors = col(cfg.prefix, "authors");
  const authorId = await firstId(cfg, authors).catch(() => null);

  let created = 0;
  for (let i = 1; i <= count; i++) {
    const n = String(i).padStart(3, "0");
    const title = `Bulk post ${n}`;
    const slug = `bulk-post-${n}-${randomUUID().slice(0, 8)}`;
    const excerpt = `Generated bulk item #${i} for infinite-list testing.`;
    const body = `<p>Bulk seed post <strong>${n}</strong>. Safe to delete.</p>`;
    const payload = {
      id: randomUUID(),
      status: "published",
      published_at: daysAgoIso(i),
      ...(authorId ? { author: authorId } : {}),
    };
    if (cfg.multilocale) {
      payload.translations = [
        {
          languages_code: cfg.locale,
          title,
          slug,
          excerpt,
          body,
        },
      ];
    } else {
      Object.assign(payload, { title, slug, excerpt, body });
    }
    await api(cfg, "POST", `/items/${posts}`, payload);
    created++;
  }
  return { collection: posts, created };
}

async function seedProjects(cfg, count) {
  const projects = col(cfg.prefix, "projects");
  let created = 0;
  for (let i = 1; i <= count; i++) {
    const n = String(i).padStart(3, "0");
    const title = `Bulk project ${n}`;
    const slug = `bulk-project-${n}-${randomUUID().slice(0, 8)}`;
    const summary = `Generated bulk project #${i} for infinite-list testing.`;
    const body = `<p>Bulk seed project <strong>${n}</strong>. Safe to delete.</p>`;
    const payload = {
      id: randomUUID(),
      status: "published",
      sort: 1000 + i,
      client: "Bulk Client",
      location: "Remote",
      completed_on: daysAgoIso(i).slice(0, 10),
    };
    if (cfg.multilocale) {
      payload.translations = [
        {
          languages_code: cfg.locale,
          title,
          slug,
          summary,
          body,
        },
      ];
    } else {
      Object.assign(payload, { title, slug, summary, body });
    }
    await api(cfg, "POST", `/items/${projects}`, payload);
    created++;
  }
  return { collection: projects, created };
}

async function seedServices(cfg, count) {
  const services = col(cfg.prefix, "services");
  let created = 0;
  for (let i = 1; i <= count; i++) {
    const n = String(i).padStart(3, "0");
    const title = `Bulk service ${n}`;
    const slug = `bulk-service-${n}-${randomUUID().slice(0, 8)}`;
    const summary = `Generated bulk service #${i} for infinite-list testing.`;
    const body = `<p>Bulk seed service <strong>${n}</strong>. Safe to delete.</p>`;
    const payload = {
      id: randomUUID(),
      status: "published",
      sort: 1000 + i,
      price_label: `From €${(i % 9) + 1}00`,
    };
    if (cfg.multilocale) {
      payload.translations = [
        {
          languages_code: cfg.locale,
          title,
          slug,
          summary,
          body,
        },
      ];
    } else {
      Object.assign(payload, { title, slug, summary, body });
    }
    await api(cfg, "POST", `/items/${services}`, payload);
    created++;
  }
  return { collection: services, created };
}

const SEEDERS = {
  blog: seedBlog,
  projects: seedProjects,
  services: seedServices,
};

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const cfg = resolveConfig(args);
  const modules = args.module === "all" ? MODULES : [args.module];

  console.log(
    `Directus ${cfg.url} · example=${cfg.example} · prefix=${JSON.stringify(cfg.prefix)} · multilocales=${cfg.multilocale} · count=${args.count}`,
  );

  for (const mod of modules) {
    const result = await SEEDERS[mod](cfg, args.count);
    console.log(`✓ ${mod}: created ${result.created} in ${result.collection}`);
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
