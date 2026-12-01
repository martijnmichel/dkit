import {
  directusAssetUrl,
  directusFileId,
  dkitQueryFailed,
  getDirectus,
  readItems,
} from "@/lib/dkit/client";
import { collections } from "@/lib/dkit/config";
import { queryLimit, statusFilter } from "@/lib/dkit/helpers";
import {
  requireLocaleTranslation,
  resolveLocale,
  translationsDeepFilter,
  withLocale,
} from "@/lib/dkit/i18n";
import type {
  GetTestimonialsOptions,
  Testimonial,
  TestimonialRow,
} from "./types.multilocale";

export type {
  DirectusFileRef,
  GetTestimonialsOptions,
  Testimonial,
  TestimonialRow,
  TestimonialTranslation,
} from "./types.multilocale";

function flattenTestimonial(
  row: TestimonialRow,
  locale: string,
): Testimonial | null {
  return withLocale(
    row,
    locale,
    (r, t) => ({
      id: r.id,
      status: r.status,
      quote: t.quote,
      author_name: r.author_name,
      author_role: t.author_role ?? null,
      company: r.company ?? null,
      avatar: r.avatar,
      sort: r.sort ?? null,
    }),
    { required: ["quote"] },
  );
}

const TESTIMONIAL_FIELDS = [
  "id",
  "status",
  "author_name",
  "company",
  "avatar",
  "sort",
  { translations: ["id", "languages_code", "quote", "author_role"] },
] as const;

export function testimonialAvatarUrl(testimonial: Testimonial): string | null {
  const id = directusFileId(testimonial.avatar);
  return id ? directusAssetUrl(id) : null;
}

export async function getTestimonials(
  options: GetTestimonialsOptions = {},
): Promise<Testimonial[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.testimonials) {
    dkitQueryFailed(
      "collections.testimonials missing — re-run `dkit add testimonials`",
    );
    return [];
  }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const and: object[] = [requireLocaleTranslation(locale, ["quote"])];
  if (status) and.unshift(status);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.testimonials, {
        filter: { _and: and },
        deep: translationsDeepFilter(locale),
        fields: [...TESTIMONIAL_FIELDS],
        sort: options.sort ?? ["sort", "author_name"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as TestimonialRow[])
      .map((r) => flattenTestimonial(r, locale))
      .filter((t): t is Testimonial => t != null);
  } catch (err) {
    dkitQueryFailed(`getTestimonials failed`, err);
    return [];
  }
}

export async function getTestimonialById(
  id: string,
  options: { locale?: string } = {},
): Promise<Testimonial | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.testimonials) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const rows = await client.request(
      readItems(collections.testimonials, {
        filter: {
          _and: [
            { id: { _eq: id } },
            requireLocaleTranslation(locale, ["quote"]),
          ],
        },
        deep: translationsDeepFilter(locale),
        fields: [...TESTIMONIAL_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as TestimonialRow[])[0];
    return row ? flattenTestimonial(row, locale) : null;
  } catch (err) {
    dkitQueryFailed(`getTestimonialById(${id}) failed`, err);
    return null;
  }
}
