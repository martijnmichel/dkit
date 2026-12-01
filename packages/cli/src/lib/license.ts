import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { DkitProjectConfig } from "@dkit/shared";

const DEFAULT_REGISTRY_API = "https://dkit.run/api";
/** Local `pnpm --filter @dkit/www dev` — debug licenses live in apps/www/data/. */
const LOCAL_REGISTRY_API = "http://localhost:3000/api";

export type DkitCredentials = {
  licenseKey?: string;
  registryApi?: string;
};

/** True when this CLI binary is from a dkit monorepo checkout (linked/shim). */
export function isLocalMonorepoCli(): boolean {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const roots = [
    path.resolve(here, ".."), // packages/cli (dist/)
    path.resolve(here, "../.."), // packages/cli (src/lib via tsx)
    path.resolve(here, "../../.."),
  ];
  for (const root of roots) {
    if (
      fs.existsSync(path.join(root, "apps/www/package.json")) &&
      fs.existsSync(path.join(root, "packages/cli/package.json"))
    ) {
      return true;
    }
  }
  return false;
}

function isProdRegistryApi(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    return host === "dkit.run" || host.endsWith(".dkit.run");
  } catch {
    return /dkit\.run/i.test(url);
  }
}

export type VerifiedLicense = {
  email: string;
  products: string[];
  createdAt?: string;
};

export function credentialsPath(): string {
  const override = process.env.DKIT_CONFIG_DIR;
  const dir = override
    ? path.resolve(override)
    : path.join(os.homedir(), ".config", "dkit");
  return path.join(dir, "credentials.json");
}

export function readCredentials(): DkitCredentials {
  const file = credentialsPath();
  if (!fs.existsSync(file)) return {};
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as DkitCredentials;
  } catch {
    return {};
  }
}

export function writeCredentials(next: DkitCredentials): void {
  const file = credentialsPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const merged = { ...readCredentials(), ...next };
  fs.writeFileSync(file, JSON.stringify(merged, null, 2) + "\n", {
    mode: 0o600,
  });
}

export function clearCredentials(): void {
  const file = credentialsPath();
  if (fs.existsSync(file)) fs.unlinkSync(file);
}

export function resolveLicenseKey(
  config?: Pick<DkitProjectConfig, "licenseKey"> | null,
): string | undefined {
  return (
    process.env.DKIT_LICENSE_KEY?.trim() ||
    config?.licenseKey?.trim() ||
    readCredentials().licenseKey?.trim() ||
    undefined
  );
}

export function resolveRegistryApi(
  config?: Pick<DkitProjectConfig, "registryApi"> | null,
): string {
  const fromEnv = process.env.DKIT_REGISTRY_API?.trim();
  if (fromEnv) return fromEnv.replace(/\/$/, "");

  const fromConfig = config?.registryApi?.trim();
  if (fromConfig) return fromConfig.replace(/\/$/, "");

  const stored = readCredentials().registryApi?.trim();
  // Monorepo-linked CLI → local www (never prod registry / live Kurbo licenses).
  if (isLocalMonorepoCli()) {
    if (stored && !isProdRegistryApi(stored)) return stored.replace(/\/$/, "");
    return LOCAL_REGISTRY_API;
  }

  if (stored) return stored.replace(/\/$/, "");
  return DEFAULT_REGISTRY_API;
}

export const BUY_PAGE_BUILDER_URL =
  "https://dkit.run/docs/modules/page-builder/";

/**
 * Confirm a license key with the registry API. Throws on invalid / unreachable.
 */
export async function verifyLicenseKey(
  key: string,
  registryApi?: string,
): Promise<VerifiedLicense> {
  const api = (registryApi ?? resolveRegistryApi()).replace(/\/$/, "");
  const url = `${api}/registry/v1/me`;
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${key}` },
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Could not reach registry API at ${api} (${detail}). Is it running? Set DKIT_REGISTRY_API if needed.`,
    );
  }

  if (res.status === 401) {
    throw new Error(
      `Invalid license key. Buy at ${BUY_PAGE_BUILDER_URL} then run \`dkit login\` with the key from checkout.`,
    );
  }
  if (!res.ok) {
    throw new Error(
      `License verification failed (HTTP ${res.status}) at ${url}`,
    );
  }

  const body = (await res.json()) as {
    email?: string;
    products?: string[];
    createdAt?: string;
    error?: string;
  };
  return {
    email: body.email ?? "",
    products: body.products ?? [],
    createdAt: body.createdAt,
  };
}
