import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { DkitProjectConfig } from "@dkit/shared";

const DEFAULT_REGISTRY_API = "https://api.dkit.run";

export type DkitCredentials = {
  licenseKey?: string;
  registryApi?: string;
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
  const raw =
    process.env.DKIT_REGISTRY_API?.trim() ||
    config?.registryApi?.trim() ||
    readCredentials().registryApi?.trim() ||
    DEFAULT_REGISTRY_API;
  return raw.replace(/\/$/, "");
}

export const BUY_PAGE_BUILDER_URL =
  "https://dkit.run/docs/modules/page-builder/";
