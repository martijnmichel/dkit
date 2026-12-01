import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { licenseStorePath } from "./paths";

export type LicenseRecord = {
  key: string;
  email: string;
  products: string[];
  /** @deprecated prefer stripeSessionIds — kept for older store files */
  stripeSessionId?: string;
  stripeSessionIds?: string[];
  stripeCustomerId?: string | null;
  createdAt: string;
  updatedAt?: string;
  /** Last time we emailed the key (purchase or recovery). */
  lastEmailedAt?: string;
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

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isUnknownEmail(email: string): boolean {
  const n = normalizeEmail(email);
  return !n || n === "unknown@buyer";
}

function sessionIdsOf(license: LicenseRecord): string[] {
  const ids = new Set<string>();
  if (license.stripeSessionId) ids.add(license.stripeSessionId);
  for (const id of license.stripeSessionIds ?? []) ids.add(id);
  return [...ids];
}

function touchSession(license: LicenseRecord, sessionId: string): void {
  const ids = new Set(sessionIdsOf(license));
  ids.add(sessionId);
  license.stripeSessionIds = [...ids];
  license.stripeSessionId = sessionId;
}

function mergeProducts(license: LicenseRecord, products: string[]): void {
  license.products = [...new Set([...license.products, ...products])];
}

export function findLicense(key: string): LicenseRecord | null {
  const normalized = key.trim();
  if (!normalized) return null;
  return readStore().licenses.find((l) => l.key === normalized) ?? null;
}

export function findLicenseByEmail(email: string): LicenseRecord | null {
  if (isUnknownEmail(email)) return null;
  const emailNorm = normalizeEmail(email);
  return (
    readStore().licenses.find((l) => normalizeEmail(l.email) === emailNorm) ??
    null
  );
}

export function touchLicenseEmailed(key: string): void {
  const store = readStore();
  const license = store.licenses.find((l) => l.key === key);
  if (!license) return;
  license.lastEmailedAt = new Date().toISOString();
  license.updatedAt = license.lastEmailedAt;
  writeStore(store);
}

export function licenseHasProduct(
  license: LicenseRecord,
  product: string,
): boolean {
  return license.products.includes(product);
}

export type UpsertLicenseResult = {
  license: LicenseRecord;
  /** True when a brand-new key was minted (first purchase for this buyer). */
  created: boolean;
};

/**
 * One durable lifetime key per buyer. Later checkouts append products to the
 * same key (never mint a second key for the same customer/email).
 * Match order: same Checkout session → Stripe customer id → email.
 */
export function upsertLicenseFromCheckout(input: {
  email: string;
  products: string[];
  stripeSessionId: string;
  stripeCustomerId?: string | null;
}): UpsertLicenseResult {
  const store = readStore();
  const email = input.email.trim();
  const emailNorm = normalizeEmail(email);
  const customerId = input.stripeCustomerId?.trim() || null;
  const now = new Date().toISOString();

  const bySession = store.licenses.find((l) =>
    sessionIdsOf(l).includes(input.stripeSessionId),
  );
  const byCustomer =
    customerId != null
      ? store.licenses.find((l) => l.stripeCustomerId === customerId)
      : undefined;
  const byEmail = !isUnknownEmail(email)
    ? store.licenses.find((l) => normalizeEmail(l.email) === emailNorm)
    : undefined;

  const existing = bySession ?? byCustomer ?? byEmail;
  if (existing) {
    mergeProducts(existing, input.products);
    touchSession(existing, input.stripeSessionId);
    if (customerId) existing.stripeCustomerId = customerId;
    if (!isUnknownEmail(email)) existing.email = email;
    existing.updatedAt = now;
    writeStore(store);
    return { license: existing, created: false };
  }

  const record: LicenseRecord = {
    key: mintLicenseKey(),
    email,
    products: [...new Set(input.products)],
    stripeSessionId: input.stripeSessionId,
    stripeSessionIds: [input.stripeSessionId],
    stripeCustomerId: customerId,
    createdAt: now,
    updatedAt: now,
  };
  store.licenses.push(record);
  writeStore(store);
  return { license: record, created: true };
}
