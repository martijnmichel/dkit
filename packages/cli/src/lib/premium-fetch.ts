import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  isPremiumAccess,
  type RegistryIndexItem,
} from "@dkit/shared";
import {
  buyUrlForProduct,
  isLocalMonorepoCli,
  resolveLicenseKey,
  resolveRegistryApi,
  verifyLicenseKey,
} from "./license.js";
import type { DkitProjectConfig } from "@dkit/shared";

function premiumRegistryRoots(): string[] {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const roots = new Set<string>();

  const monorepoEnv = process.env.DKIT_MONOREPO_ROOT?.trim();
  if (monorepoEnv) {
    roots.add(path.resolve(monorepoEnv, "packages/registry-premium"));
  }

  // Walk up from the bundled CLI (`dist/bin.js`) or source (`src/lib/*.ts`).
  for (const start of [here, process.cwd()]) {
    let dir = path.resolve(start);
    for (let i = 0; i < 8; i++) {
      const cliPkg = path.join(dir, "packages/cli/package.json");
      const premium = path.join(dir, "packages/registry-premium");
      if (fs.existsSync(cliPkg) && fs.existsSync(premium)) {
        roots.add(premium);
      }
      // Also when cwd/start is already packages/cli or packages/
      const sibling = path.join(dir, "registry-premium");
      if (fs.existsSync(sibling)) roots.add(sibling);
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }

  roots.add(path.resolve(process.cwd(), "packages/registry-premium"));
  return [...roots];
}

/**
 * Local submodule path for maintainers.
 * Only used when `DKIT_ALLOW_LOCAL_PREMIUM=1` — otherwise installs require a license.
 */
export function localPremiumItemDir(id: string): string | null {
  for (const root of premiumRegistryRoots()) {
    for (const kind of ["modules", "blocks"] as const) {
      const dir = path.join(root, kind, id);
      if (fs.existsSync(path.join(dir, "module.json"))) return dir;
    }
    const recipeDir = path.join(root, "recipes", id);
    if (fs.existsSync(path.join(recipeDir, "recipe.json"))) return recipeDir;
    // Also try registry.premium.json paths
    const indexFile = path.join(root, "registry.premium.json");
    if (fs.existsSync(indexFile)) {
      const index = JSON.parse(fs.readFileSync(indexFile, "utf8")) as {
        items: Array<{ id: string; path?: string; type?: string }>;
      };
      const item = index.items.find((i) => i.id === id);
      if (item?.path) {
        const dir = path.join(root, item.path);
        if (
          fs.existsSync(path.join(dir, "module.json")) ||
          fs.existsSync(path.join(dir, "recipe.json"))
        ) {
          return dir;
        }
      }
    }
  }
  return null;
}

export function allowLocalPremium(): boolean {
  const v = process.env.DKIT_ALLOW_LOCAL_PREMIUM?.trim().toLowerCase();
  if (v === "0" || v === "false" || v === "no") return false;
  if (v === "1" || v === "true" || v === "yes") return true;
  // Linked monorepo CLI: use packages/registry-premium source when present.
  return isLocalMonorepoCli();
}

export function needsPremiumFetch(entry: RegistryIndexItem): boolean {
  return entry.remote === true || isPremiumAccess(entry.access);
}

/** Fail fast before prompts when a premium item can't be installed yet. */
export async function ensurePremiumAccess(
  entry: RegistryIndexItem,
  config?: DkitProjectConfig | null,
): Promise<void> {
  if (!needsPremiumFetch(entry)) return;
  if (allowLocalPremium() && localPremiumItemDir(entry.id)) return;

  const license = resolveLicenseKey(config);
  const product = entry.access?.product;
  const buyUrl = buyUrlForProduct(product);
  if (!license) {
    throw new Error(
      `"${entry.id}" is a premium module. Buy it at ${buyUrl} then run \`dkit login\`, or set DKIT_LICENSE_KEY.` +
        (localPremiumItemDir(entry.id)
          ? ` (monorepo: linked CLI should use packages/registry-premium automatically; or set DKIT_ALLOW_LOCAL_PREMIUM=1)`
          : ""),
    );
  }

  const me = await verifyLicenseKey(license, resolveRegistryApi(config));
  if (product && !me.products.includes(product)) {
    throw new Error(
      `License does not include "${product}" (have: ${me.products.join(", ") || "none"}). Buy at ${buyUrl}`,
    );
  }
}

export async function ensurePremiumAccessForIds(
  ids: string[],
  index: { items: RegistryIndexItem[] },
  config?: DkitProjectConfig | null,
): Promise<void> {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    const entry = index.items.find((i) => i.id === id);
    if (entry) await ensurePremiumAccess(entry, config);
  }
}

/**
 * Resolve a premium item directory via license + registry API.
 * Local submodule bypass requires `DKIT_ALLOW_LOCAL_PREMIUM=1`.
 */
export async function resolvePremiumItemDir(
  entry: RegistryIndexItem,
  config?: DkitProjectConfig | null,
): Promise<string> {
  if (allowLocalPremium()) {
    const local = localPremiumItemDir(entry.id);
    if (local) return local;
  }

  const license = resolveLicenseKey(config);
  const buyUrl = buyUrlForProduct(entry.access?.product);
  if (!license) {
    throw new Error(
      `"${entry.id}" is a premium module. Buy it at ${buyUrl} then run \`dkit login\`, or set DKIT_LICENSE_KEY.` +
        (localPremiumItemDir(entry.id)
          ? ` (monorepo tip: DKIT_ALLOW_LOCAL_PREMIUM=1 to use packages/registry-premium)`
          : ""),
    );
  }

  const api = resolveRegistryApi(config);
  let res: Response;
  try {
    res = await fetch(`${api}/registry/v1/items/${encodeURIComponent(entry.id)}`, {
      headers: { Authorization: `Bearer ${license}` },
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Could not download "${entry.id}" from ${api} (${detail}). Is the registry API running?`,
    );
  }

  if (res.status === 401 || res.status === 403) {
    const body = (await res.json().catch(() => ({}))) as {
      error?: string;
      buyUrl?: string;
    };
    throw new Error(
      body.error
        ? `${body.error}${body.buyUrl ? ` — ${body.buyUrl}` : ""}`
        : `License rejected for "${entry.id}". Buy at ${buyUrl}`,
    );
  }
  if (!res.ok) {
    throw new Error(
      `Failed to download premium item "${entry.id}": HTTP ${res.status}`,
    );
  }

  const version =
    res.headers.get("x-dkit-item-version") || entry.version || "0.0.0";
  const cacheRoot = path.join(os.homedir(), ".cache", "dkit", "premium");
  const dest = path.join(cacheRoot, `${entry.id}@${version}`);
  if (
    fs.existsSync(path.join(dest, "module.json")) ||
    fs.existsSync(path.join(dest, "recipe.json"))
  ) {
    return dest;
  }

  fs.mkdirSync(cacheRoot, { recursive: true });
  const tarPath = path.join(cacheRoot, `${entry.id}@${version}.tar.gz`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(tarPath, buf);

  const extractParent = path.join(cacheRoot, `_extract_${entry.id}_${version}`);
  fs.rmSync(extractParent, { recursive: true, force: true });
  fs.mkdirSync(extractParent, { recursive: true });
  execFileSync("tar", ["-xzf", tarPath, "-C", extractParent], {
    stdio: "pipe",
  });

  // tarball contains a single top-level folder (module or block id)
  const kids = fs.readdirSync(extractParent);
  if (kids.length !== 1) {
    throw new Error(`Unexpected premium tarball layout for ${entry.id}`);
  }
  const extracted = path.join(extractParent, kids[0]!);
  fs.rmSync(dest, { recursive: true, force: true });
  fs.renameSync(extracted, dest);
  fs.rmSync(extractParent, { recursive: true, force: true });
  return dest;
}
