import {
  directusAssetUrl,
  directusFileId,
  dkitQueryFailed,
  getDirectus,
  readItem,
  readItems,
} from "@/lib/dkit/client";
import { collections } from "@/lib/dkit/config";
import type { GetTestimonialsOptions, Testimonial } from "./types";

export type {
  DirectusFileRef,
  GetTestimonialsOptions,
  Testimonial,
} from "./types";

const TESTIMONIAL_FIELDS = [
  "id",
  "status",
  "quote",
  "author_name",
  "author_role",
  "company",
  "avatar",
  "sort",
] as const;

export function testimonialAvatarUrl(
  testimonial: Testimonial,
): string | null {
  const id = directusFileId(testimonial.avatar);
  return id ? directusAssetUrl(id) : null;
}

function statusFilter(status: string | null | undefined) {
  if (status === null) return undefined;
  return { status: { _eq: status ?? "published" } };
}

function queryLimit(limit: number | undefined): number | undefined {
  return typeof limit === "number" && Number.isFinite(limit) ? limit : undefined;
}

/** Testimonials, sorted by manual sort then author name. Defaults to status=published. */
export async function getTestimonials(
  options: GetTestimonialsOptions = {},
): Promise<Testimonial[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.testimonials) {
    dkitQueryFailed(
      'collections.testimonials missing from lib/dkit/config — re-run `dkit add testimonials`',
    );
    return [];
  }
  const status = statusFilter(options.status);
  const limit = queryLimit(options.limit);
  try {
    return await client.request(
      readItems(collections.testimonials, {
        filter: status,
        fields: [...TESTIMONIAL_FIELDS],
        sort: options.sort ?? ["sort", "author_name"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
  } catch (err) {
    dkitQueryFailed(
      `getTestimonials failed (collection=${collections.testimonials})`,
      err,
    );
    return [];
  }
}

export async function getTestimonialById(
  id: string,
): Promise<Testimonial | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.testimonials) return null;
  try {
    return await client.request(
      readItem(collections.testimonials, id, {
        fields: [...TESTIMONIAL_FIELDS],
      }),
    );
  } catch (err) {
    dkitQueryFailed(`getTestimonialById(${id}) failed`, err);
    return null;
  }
}
