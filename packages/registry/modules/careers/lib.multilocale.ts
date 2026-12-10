"use server";

import {
  createItem,
  queryFailed,
  getDirectus,
  readItems,
} from "@/lib/dkit/client";
import { collections } from "@/lib/dkit/config";
import { queryLimit, statusFilter } from "@/lib/dkit/helpers";
import {
  requireLocaleTranslation,
  requireLocaleTranslationBySlug,
  resolveLocale,
  translationsDeepFilter,
  withLocale,
} from "@/lib/dkit/i18n";
import { z } from "zod";
import type {
  CareersApplicationFormState,
  CareersApplication,
  CareersApplicationInput,
  CareersJob,
  CareersJobRow,
  GetCareersJobBySlugOptions,
  GetCareersJobsOptions,
} from "./types.multilocale";

export type {
  CareersApplicationFormState,
  CareersApplication,
  CareersApplicationInput,
  CareersJob,
  CareersJobRow,
  CareersJobTranslation,
  GetCareersJobBySlugOptions,
  GetCareersJobsOptions,
} from "./types.multilocale";

function flattenJob(row: CareersJobRow, locale: string): CareersJob | null {
  return withLocale(
    row,
    locale,
    (r, t) => ({
      id: r.id,
      status: r.status,
      title: t.title,
      slug: t.slug,
      employment_type: r.employment_type ?? null,
      location_label: t.location_label ?? null,
      summary: t.summary ?? null,
      body: t.body ?? null,
      published_at: r.published_at ?? null,
      sort: r.sort ?? null,
    }),
    { required: ["title", "slug"] },
  );
}

const JOB_LIST_FIELDS = [
  "id",
  "status",
  "employment_type",
  "published_at",
  "sort",
  {
    translations: [
      "id",
      "languages_code",
      "title",
      "slug",
      "location_label",
      "summary",
    ],
  },
] as const;

const JOB_DETAIL_FIELDS = [
  "id",
  "status",
  "employment_type",
  "published_at",
  "sort",
  {
    translations: [
      "id",
      "languages_code",
      "title",
      "slug",
      "location_label",
      "summary",
      "body",
    ],
  },
] as const;

export async function getCareersJobs(
  options: GetCareersJobsOptions = {},
): Promise<CareersJob[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.jobs) {
    queryFailed("collections.jobs missing — re-run `dkit add careers`");
    return [];
  }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const filter = status
    ? { _and: [status, requireLocaleTranslation(locale)] }
    : requireLocaleTranslation(locale);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.jobs, {
        filter,
        deep: translationsDeepFilter(locale),
        fields: [...JOB_LIST_FIELDS],
        sort: options.sort ?? ["sort", "-published_at"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as CareersJobRow[])
      .map((r) => flattenJob(r, locale))
      .filter((j): j is CareersJob => j != null);
  } catch (err) {
    queryFailed(`getCareersJobs failed`, err);
    return [];
  }
}

export async function getCareersJobBySlug(
  slug: string,
  options: GetCareersJobBySlugOptions = {},
): Promise<CareersJob | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.jobs) {
    queryFailed("collections.jobs missing");
    return null;
  }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const bySlug = requireLocaleTranslationBySlug(locale, slug);
  const filter = status ? { _and: [status, bySlug] } : bySlug;
  try {
    const rows = await client.request(
      readItems(collections.jobs, {
        filter,
        deep: translationsDeepFilter(locale),
        fields: [...JOB_DETAIL_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as CareersJobRow[])[0];
    return row ? flattenJob(row, locale) : null;
  } catch (err) {
    queryFailed(`getCareersJobBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getCareersJobById(
  id: string,
  options: GetCareersJobBySlugOptions = {},
): Promise<CareersJob | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.jobs) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const rows = await client.request(
      readItems(collections.jobs, {
        filter: {
          _and: [{ id: { _eq: id } }, requireLocaleTranslation(locale)],
        },
        deep: translationsDeepFilter(locale),
        fields: [...JOB_DETAIL_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as CareersJobRow[])[0];
    return row ? flattenJob(row, locale) : null;
  } catch (err) {
    queryFailed(`getCareersJobById(${id}) failed`, err);
    return null;
  }
}

/** Short aliases for convenience. */
export const getJobs = getCareersJobs;
export const getJobBySlug = getCareersJobBySlug;
export const getJobById = getCareersJobById;

const applicationSchema = z.object({
  name: z.string().min(1, "Name is required").max(120),
  email: z.string().email("Enter a valid email address").max(200),
  phone: z.string().max(40).nullable().optional(),
  linkedin_url: z.string().url("Enter a valid URL").max(2000).nullable().optional(),
  message: z.string().max(5000).nullable().optional(),
  job: z.string().uuid().nullable().optional(),
  locale: z.string().max(15).nullable().optional(),
});

/** Create a job application (inbox) with optional locale. */
export async function createCareersApplication(
  input: CareersApplicationInput,
): Promise<{ ok: true; id?: string } | { ok: false; error: string }> {
  const locale = await resolveLocale(input.locale);
  const parsed = applicationSchema.safeParse({ ...input, locale });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const client = getDirectus();
  if (!client) return { ok: false, error: "Missing DIRECTUS_URL" };

  try {
    const row = await client.request(
      createItem(collections.job_applications, parsed.data),
    );
    return { ok: true, id: (row as CareersApplication)?.id };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Submission failed",
    };
  }
}

/** Server Action for the apply form UI. */
export async function submitCareersApplication(
  _prev: CareersApplicationFormState,
  formData: FormData,
): Promise<CareersApplicationFormState> {
  const raw = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: formData.get("phone") ? String(formData.get("phone")) : null,
    linkedin_url: formData.get("linkedin_url")
      ? String(formData.get("linkedin_url"))
      : null,
    message: formData.get("message") ? String(formData.get("message")) : null,
    job: formData.get("job") ? String(formData.get("job")) : null,
    locale: formData.get("locale") ? String(formData.get("locale")) : null,
  };
  const result = await createCareersApplication(raw);
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true };
}
