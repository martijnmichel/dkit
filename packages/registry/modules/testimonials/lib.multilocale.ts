import {
  directusAssetUrl,
  directusFileId,
  dkitQueryFailed,
  getDirectus,
  readItem,
  readItems,
} from "@/lib/dkit/client";
import { collections } from "@/lib/dkit/config";
import {
  isUsableTranslation,
  pickTranslation,
  requireLocaleTranslation,
  resolveLocale,
  translationsDeepFilter,
} from "@/lib/dkit/i18n";
import type { GetTestimonialsOptions, Testimonial, TestimonialTranslation } from "./types";

export type { DirectusFileRef, GetTestimonialsOptions, Testimonial, TestimonialTranslation } from "./types";

function flattenTestimonial(row: Record<string, unknown>, locale: string): Testimonial | null {
  const trans = pickTranslation(row.translations as TestimonialTranslation[] | undefined, locale);
  if (!isUsableTranslation(trans, ["quote"])) return null;

  return {
    id: row.id as string,
    status: row.status as Testimonial["status"],
    quote: trans!.quote!,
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
  const and: Record<string, unknown>[] = [
    requireLocaleTranslation(locale, ["quote"]),
  ];
  if (status) and.unshift(status);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(readItems(collections.testimonials, {
      filter: { _and: and },
      deep: translationsDeepFilter(locale),
      fields: [...TESTIMONIAL_FIELDS],
      sort: options.sort ?? ["sort", "author_name"],
      ...(limit !== undefined ? { limit } : {}),
    }));
    return (rows as Record<string, unknown>[])
      .map((r) => flattenTestimonial(r, locale))
      .filter((t): t is Testimonial => t != null);
  } catch (err) { dkitQueryFailed(`getTestimonials failed`, err); return []; }
}

export async function getTestimonialById(id: string, options: { locale?: string } = {}): Promise<Testimonial | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.testimonials) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const rows = await client.request(readItems(collections.testimonials, {
      filter: {
        _and: [
          { id: { _eq: id } },
          requireLocaleTranslation(locale, ["quote"]),
        ],
      },
      deep: translationsDeepFilter(locale),
      fields: [...TESTIMONIAL_FIELDS],
      limit: 1,
    }));
    const row = (rows as Record<string, unknown>[])[0];
    return row ? flattenTestimonial(row as Record<string, unknown>, locale) : null;
  } catch (err) { dkitQueryFailed(`getTestimonialById(${id}) failed`, err); return null; }
}
