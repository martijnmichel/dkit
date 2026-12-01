import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  KURBO_CUSTOMER_ROLE_ID,
  cmsConfigured,
  cmsRequest,
} from "./cms";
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
  /** Directus dkit_license id when stored on cms.kurbo.dev */
  id?: string | number;
  /** Linked directus_users id */
  userId?: string | null;
};

type Store = { licenses: LicenseRecord[] };

type DkitLicenseRow = {
  id: string | number;
  key: string;
  email: string;
  user?: string | null;
  products?: string[] | null;
  stripe_customer_id?: string | null;
  stripe_session_id?: string | null;
  stripe_session_ids?: string[] | null;
  last_emailed_at?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
};

function useCms(): boolean {
  // Never write prod Kurbo from local `next dev`. JSON under data/licenses.json
  // (or LICENSE_STORE) is the debug store. Production + token → cms.kurbo.dev.
  if (process.env.LICENSE_STORE?.trim()) return false;
  if (process.env.NODE_ENV !== "production") return false;
  if (process.env.DKIT_LICENSE_BACKEND?.trim() === "file") return false;
  return cmsConfigured();
}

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

function fromRow(row: DkitLicenseRow): LicenseRecord {
  const sessions = Array.isArray(row.stripe_session_ids)
    ? row.stripe_session_ids
    : [];
  return {
    id: row.id,
    key: row.key,
    email: row.email,
    products: Array.isArray(row.products) ? row.products : [],
    stripeCustomerId: row.stripe_customer_id ?? null,
    stripeSessionId: row.stripe_session_id ?? sessions[0],
    stripeSessionIds: sessions.length
      ? sessions
      : row.stripe_session_id
        ? [row.stripe_session_id]
        : [],
    lastEmailedAt: row.last_emailed_at ?? undefined,
    createdAt: row.date_created || new Date().toISOString(),
    updatedAt: row.date_updated ?? undefined,
    userId: row.user ?? null,
  };
}

async function cmsFindByKey(key: string): Promise<LicenseRecord | null> {
  const rows = await cmsRequest<DkitLicenseRow[]>(
    "GET",
    `/items/dkit_license?filter[key][_eq]=${encodeURIComponent(key)}&limit=1`,
  );
  return rows[0] ? fromRow(rows[0]) : null;
}

async function cmsFindByEmail(email: string): Promise<LicenseRecord | null> {
  const rows = await cmsRequest<DkitLicenseRow[]>(
    "GET",
    `/items/dkit_license?filter[email][_eq]=${encodeURIComponent(email)}&limit=1`,
  );
  return rows[0] ? fromRow(rows[0]) : null;
}

async function cmsFindByCustomer(
  customerId: string,
): Promise<LicenseRecord | null> {
  const rows = await cmsRequest<DkitLicenseRow[]>(
    "GET",
    `/items/dkit_license?filter[stripe_customer_id][_eq]=${encodeURIComponent(customerId)}&limit=1`,
  );
  return rows[0] ? fromRow(rows[0]) : null;
}

async function cmsFindBySession(
  sessionId: string,
): Promise<LicenseRecord | null> {
  // Directus json fields do not support `_contains` — match the latest
  // session column only. Email / Stripe customer still catch upgrades.
  const rows = await cmsRequest<DkitLicenseRow[]>(
    "GET",
    `/items/dkit_license?filter[stripe_session_id][_eq]=${encodeURIComponent(sessionId)}&limit=1`,
  );
  return rows[0] ? fromRow(rows[0]) : null;
}

async function ensureCmsUser(email: string): Promise<string | null> {
  if (isUnknownEmail(email)) return null;
  const users = await cmsRequest<{ id: string }[]>(
    "GET",
    `/users?filter[email][_eq]=${encodeURIComponent(normalizeEmail(email))}&fields=id,email&limit=1`,
  );
  if (users[0]?.id) return users[0].id;

  const created = await cmsRequest<{ id: string }>("POST", "/users", {
    email: normalizeEmail(email),
    role: KURBO_CUSTOMER_ROLE_ID,
    status: "active",
    password: crypto.randomBytes(24).toString("hex"),
  });
  return created.id;
}

async function cmsSave(
  license: LicenseRecord,
  opts: { create: boolean },
): Promise<LicenseRecord> {
  const payload = {
    key: license.key,
    email: license.email,
    user: license.userId ?? null,
    products: license.products,
    stripe_customer_id: license.stripeCustomerId ?? null,
    stripe_session_id: license.stripeSessionId ?? null,
    stripe_session_ids: sessionIdsOf(license),
    last_emailed_at: license.lastEmailedAt ?? null,
  };

  if (opts.create) {
    const row = await cmsRequest<DkitLicenseRow>(
      "POST",
      "/items/dkit_license",
      payload,
    );
    return fromRow(row);
  }

  if (license.id == null) {
    throw new Error("Cannot update license without Directus id");
  }
  const row = await cmsRequest<DkitLicenseRow>(
    "PATCH",
    `/items/dkit_license/${license.id}`,
    payload,
  );
  return fromRow(row);
}

export async function findLicense(key: string): Promise<LicenseRecord | null> {
  const normalized = key.trim();
  if (!normalized) return null;
  if (useCms()) return cmsFindByKey(normalized);
  return readStore().licenses.find((l) => l.key === normalized) ?? null;
}

export async function findLicenseByEmail(
  email: string,
): Promise<LicenseRecord | null> {
  if (isUnknownEmail(email)) return null;
  const emailNorm = normalizeEmail(email);
  if (useCms()) return cmsFindByEmail(emailNorm);
  return (
    readStore().licenses.find((l) => normalizeEmail(l.email) === emailNorm) ??
    null
  );
}

export async function touchLicenseEmailed(key: string): Promise<void> {
  if (useCms()) {
    const license = await cmsFindByKey(key.trim());
    if (!license?.id) return;
    const now = new Date().toISOString();
    await cmsRequest("PATCH", `/items/dkit_license/${license.id}`, {
      last_emailed_at: now,
    });
    return;
  }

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
export async function upsertLicenseFromCheckout(input: {
  email: string;
  products: string[];
  stripeSessionId: string;
  stripeCustomerId?: string | null;
}): Promise<UpsertLicenseResult> {
  const email = input.email.trim();
  const emailNorm = normalizeEmail(email);
  const customerId = input.stripeCustomerId?.trim() || null;
  const now = new Date().toISOString();

  if (useCms()) {
    const bySession = await cmsFindBySession(input.stripeSessionId);
    const byCustomer = customerId
      ? await cmsFindByCustomer(customerId)
      : null;
    const byEmail = !isUnknownEmail(email)
      ? await cmsFindByEmail(emailNorm)
      : null;
    const existing = bySession ?? byCustomer ?? byEmail;

    if (existing) {
      mergeProducts(existing, input.products);
      touchSession(existing, input.stripeSessionId);
      if (customerId) existing.stripeCustomerId = customerId;
      if (!isUnknownEmail(email)) existing.email = email;
      if (!existing.userId && !isUnknownEmail(email)) {
        existing.userId = await ensureCmsUser(email);
      }
      existing.updatedAt = now;
      const saved = await cmsSave(existing, { create: false });
      return { license: saved, created: false };
    }

    const userId = await ensureCmsUser(email);
    const record: LicenseRecord = {
      key: mintLicenseKey(),
      email,
      products: [...new Set(input.products)],
      stripeSessionId: input.stripeSessionId,
      stripeSessionIds: [input.stripeSessionId],
      stripeCustomerId: customerId,
      createdAt: now,
      updatedAt: now,
      userId,
    };
    const saved = await cmsSave(record, { create: true });
    return { license: saved, created: true };
  }

  const store = readStore();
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
