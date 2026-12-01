import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import {
  isPremiumAccess,
  type RegistryIndexItem,
} from "@dkit/shared";
import {
  BUY_PAGE_BUILDER_URL,
  resolveLicenseKey,
  resolveRegistryApi,
} from "./license.js";
import type { DkitProjectConfig } from "@dkit/shared";

/** Local submodule path for maintainers (optional). */
export function localPremiumItemDir(id: string): string | null {
  const candidates = [
    path.resolve(process.cwd(), "packages/registry-premium"),
    path.resolve(process.cwd(), "../../packages/registry-premium"),
  ];
  for (const root of candidates) {
    for (const kind of ["modules", "blocks"] as const) {
      const dir = path.join(root, kind, id);
      if (fs.existsSync(path.join(dir, "module.json"))) return dir;
    }
    // Also try registry.premium.json paths
    const indexFile = path.join(root, "registry.premium.json");
    if (fs.existsSync(indexFile)) {
      const index = JSON.parse(fs.readFileSync(indexFile, "utf8")) as {
        items: Array<{ id: string; path?: string }>;
      };
      const item = index.items.find((i) => i.id === id);
      if (item?.path) {
        const dir = path.join(root, item.path);
        if (fs.existsSync(path.join(dir, "module.json"))) return dir;
      }
    }
  }
  return null;
}

export function needsPremiumFetch(entry: RegistryIndexItem): boolean {
  return entry.remote === true || isPremiumAccess(entry.access);
}

/**
 * Resolve a local directory for a premium item: prefer submodule checkout,
 * otherwise download + extract via the registry API using a license key.
 */
export async function resolvePremiumItemDir(
  entry: RegistryIndexItem,
  config?: DkitProjectConfig | null,
): Promise<string> {
  const local = localPremiumItemDir(entry.id);
  if (local) return local;

  const license = resolveLicenseKey(config);
  if (!license) {
    throw new Error(
      `"${entry.id}" is a premium module. Buy it at ${BUY_PAGE_BUILDER_URL} then run \`dkit login\`, or set DKIT_LICENSE_KEY.`,
    );
  }

  const api = resolveRegistryApi(config);
  const res = await fetch(`${api}/registry/v1/items/${encodeURIComponent(entry.id)}`, {
    headers: { Authorization: `Bearer ${license}` },
  });

  if (res.status === 401 || res.status === 403) {
    const body = (await res.json().catch(() => ({}))) as {
      error?: string;
      buyUrl?: string;
    };
    throw new Error(
      body.error
        ? `${body.error}${body.buyUrl ? ` — ${body.buyUrl}` : ""}`
        : `License rejected for "${entry.id}". Buy at ${BUY_PAGE_BUILDER_URL}`,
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
  if (fs.existsSync(path.join(dest, "module.json"))) {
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
