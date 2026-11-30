import {
  directusAssetUrl,
  directusFileId,
  dkitQueryFailed,
  getDirectus,
  readItem,
  readItems,
} from "@/lib/dkit/client";
import { collections, defaultLocale } from "@/lib/dkit/config";
import { getRequestLocale } from "@/lib/dkit/locale";
import type { DirectusFileRef, GetServiceBySlugOptions, GetServicesOptions, Service, ServiceTranslation } from "./types";

export type { DirectusFileRef, GetServiceBySlugOptions, GetServicesOptions, Service, ServiceTranslation } from "./types";

function pickTranslation<T extends { languages_code?: string | { code?: string } }>(rows: T[] | null | undefined, locale: string): T | undefined {
  if (!Array.isArray(rows) || rows.length === 0) return undefined;
  return rows.find((r) => { const c = typeof r.languages_code === "string" ? r.languages_code : r.languages_code?.code; return c === locale; }) ?? rows[0];
}

async function resolveLocale(explicit?: string | null): Promise<string> {
  if (explicit) return explicit;
  try { const r = await getRequestLocale(); if (r) return r; } catch {}
  return defaultLocale;
}

function flattenService(row: Record<string, unknown>, locale: string): Service {
  const trans = pickTranslation(row.translations as ServiceTranslation[] | undefined, locale);
  return {
    id: row.id as string,
    status: row.status as Service["status"],
    title: trans?.title ?? "",
    slug: trans?.slug ?? "",
    summary: trans?.summary ?? null,
    body: trans?.body ?? null,
    image: row.image as Service["image"],
    price_label: trans?.price_label ?? null,
    sort: (row.sort as number | null) ?? null,
  };
}

const SERVICE_LIST_FIELDS = ["id", "status", "image", "sort", { translations: ["id", "languages_code", "title", "slug", "price_label", "summary"] }] as const;
const SERVICE_DETAIL_FIELDS = ["id", "status", "image", "sort", { translations: ["id", "languages_code", "title", "slug", "price_label", "summary", "body"] }] as const;

export function serviceImageUrl(service: Service): string | null {
  const id = directusFileId(service.image as string | DirectusFileRef | null | undefined);
  return id ? directusAssetUrl(id) : null;
}

function statusFilter(s: string | null | undefined) { if (s === null) return undefined; return { status: { _eq: s ?? "published" } }; }
function queryLimit(l: number | undefined) { return typeof l === "number" && Number.isFinite(l) ? l : undefined; }

export async function getServices(options: GetServicesOptions = {}): Promise<Service[]> {
  const client = getDirectus(); if (!client) return [];
  if (!collections.services) { dkitQueryFailed('collections.services missing — re-run `dkit add services`'); return []; }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status); const and: Record<string, unknown>[] = []; if (status) and.push(status);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(readItems(collections.services, {
      filter: and.length ? { _and: and } : undefined,
      deep: { translations: { _filter: { languages_code: { _eq: locale } } } } as Record<string, unknown>,
      fields: [...SERVICE_LIST_FIELDS], sort: options.sort ?? ["sort", "title"],
      ...(limit !== undefined ? { limit } : {}),
    }));
    return (rows as Record<string, unknown>[]).map((r) => flattenService(r, locale));
  } catch (err) { dkitQueryFailed(`getServices failed`, err); return []; }
}

export async function getServiceBySlug(slug: string, options: GetServiceBySlugOptions = {}): Promise<Service | null> {
  const client = getDirectus(); if (!client) return null;
  if (!collections.services) { dkitQueryFailed("collections.services missing"); return null; }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const and: Record<string, unknown>[] = [{ translations: { _and: [{ languages_code: { _eq: locale } }, { slug: { _eq: slug } }] } }];
  if (status) and.unshift(status);
  try {
    const rows = await client.request(readItems(collections.services, { filter: { _and: and }, fields: [...SERVICE_DETAIL_FIELDS], limit: 1 }));
    const row = (rows as Record<string, unknown>[])[0]; return row ? flattenService(row, locale) : null;
  } catch (err) { dkitQueryFailed(`getServiceBySlug(${slug}) failed`, err); return null; }
}

export async function getServiceById(id: string, options: GetServiceBySlugOptions = {}): Promise<Service | null> {
  const client = getDirectus(); if (!client) return null; if (!collections.services) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const row = await client.request(readItem(collections.services, id, { fields: [...SERVICE_DETAIL_FIELDS] }));
    return row ? flattenService(row as Record<string, unknown>, locale) : null;
  } catch (err) { dkitQueryFailed(`getServiceById(${id}) failed`, err); return null; }
}
