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
import type { GetTestimonialsOptions, Testimonial, TestimonialTranslation } from "./types";

export type { DirectusFileRef, GetTestimonialsOptions, Testimonial, TestimonialTranslation } from "./types";

function pickTranslation<T extends { languages_code?: string | { code?: string } }>(
  rows: T[] | null | undefined, locale: string,
): T | undefined {
  if (!Array.isArray(rows) || rows.length === 0) return undefined;
  return rows.find((r) => { const c = typeof r.languages_code === "string" ? r.languages_code : r.languages_code?.code; return c === locale; }) ?? rows[0];
}

async function resolveLocale(explicit?: string | null): Promise<string> {
  if (explicit) return explicit;
  try { const r = await getRequestLocale(); if (r) return r; } catch {}
  return defaultLocale;
}

function flattenTestimonial(row: Record<string, unknown>, locale: string): Testimonial {
  const trans = pickTranslation(row.translations as TestimonialTranslation[] | undefined, locale);
  return {
    id: row.id as string,
    status: row.status as Testimonial["status"],
    quote: trans?.quote ?? "",
    author_name: row.author_name as string,
    author_role: trans?.author_role ?? null,
    company: (row.company as string | null) ?? null,
    avatar: row.avatar as Testimonial["avatar"],
    sort: (row.sort as number | null) ?? null,
  };
}

const TESTIMONIAL_FIELDS = [
  "id", "status", "author_name", "company", "avatar", "sort",
  { translations: ["id", "languages_code", "quote", "author_role"] },
] as const;

function statusFilter(status: string | null | undefined) {
  if (status === null) return undefined;
  return { status: { _eq: status ?? "published" } };
}

function queryLimit(limit: number | undefined): number | undefined {
  return typeof limit === "number" && Number.isFinite(limit) ? limit : undefined;
}

export function testimonialAvatarUrl(testimonial: Testimonial): string | null {
  const id = directusFileId(testimonial.avatar);
  return id ? directusAssetUrl(id) : null;
}

export async function getTestimonials(options: GetTestimonialsOptions = {}): Promise<Testimonial[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.testimonials) { dkitQueryFailed('collections.testimonials missing — re-run `dkit add testimonials`'); return []; }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(readItems(collections.testimonials, {
      filter: status,
      deep: { translations: { _filter: { languages_code: { _eq: locale } } } } as Record<string, unknown>,
      fields: [...TESTIMONIAL_FIELDS],
      sort: options.sort ?? ["sort", "author_name"],
      ...(limit !== undefined ? { limit } : {}),
    }));
    return (rows as Record<string, unknown>[]).map((r) => flattenTestimonial(r, locale));
  } catch (err) { dkitQueryFailed(`getTestimonials failed`, err); return []; }
}

export async function getTestimonialById(id: string, options: { locale?: string } = {}): Promise<Testimonial | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.testimonials) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const row = await client.request(readItem(collections.testimonials, id, { fields: [...TESTIMONIAL_FIELDS] }));
    return row ? flattenTestimonial(row as Record<string, unknown>, locale) : null;
  } catch (err) { dkitQueryFailed(`getTestimonialById(${id}) failed`, err); return null; }
}
