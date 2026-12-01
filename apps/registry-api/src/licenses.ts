import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { licenseStorePath } from "./paths.js";

export type LicenseRecord = {
  key: string;
  email: string;
  products: string[];
  stripeSessionId?: string;
  stripeCustomerId?: string | null;
  createdAt: string;
};

type Store = { licenses: LicenseRecord[] };

function readStore(): Store {
  const file = licenseStorePath();
  if (!fs.existsSync(file)) return { licenses: [] };
  return JSON.parse(fs.readFileSync(file, "utf8")) as Store;
}

function writeStore(store: Store): void {
  const file = licenseStorePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(store, null, 2) + "\n");
}

export function mintLicenseKey(): string {
  return `dkit_${crypto.randomBytes(24).toString("base64url")}`;
}

export function findLicense(key: string): LicenseRecord | null {
  const normalized = key.trim();
  if (!normalized) return null;
  return readStore().licenses.find((l) => l.key === normalized) ?? null;
}

export function licenseHasProduct(
  license: LicenseRecord,
  product: string,
): boolean {
  return license.products.includes(product);
}

export function upsertLicenseFromCheckout(input: {
  email: string;
  products: string[];
  stripeSessionId: string;
  stripeCustomerId?: string | null;
}): LicenseRecord {
  const store = readStore();
  const existing = store.licenses.find(
    (l) => l.stripeSessionId === input.stripeSessionId,
  );
  if (existing) {
    const merged = new Set([...existing.products, ...input.products]);
    existing.products = [...merged];
    existing.email = input.email || existing.email;
    writeStore(store);
    return existing;
  }

  const record: LicenseRecord = {
    key: mintLicenseKey(),
    email: input.email,
    products: [...new Set(input.products)],
    stripeSessionId: input.stripeSessionId,
    stripeCustomerId: input.stripeCustomerId ?? null,
    createdAt: new Date().toISOString(),
  };
  store.licenses.push(record);
  writeStore(store);
  return record;
}
