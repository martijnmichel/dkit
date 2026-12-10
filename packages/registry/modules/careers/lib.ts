"use server";

import {
  createItem,
  queryFailed,
  getDirectus,
  readItem,
  readItems,
} from "@/lib/dkit/client";
import { collections } from "@/lib/dkit/config";
import { queryLimit, statusFilter } from "@/lib/dkit/helpers";
import { z } from "zod";
import type {
  CareersApplicationFormState,
  CareersApplication,
  CareersApplicationInput,
  CareersJob,
  GetCareersJobBySlugOptions,
  GetCareersJobsOptions,
} from "./types";

export type {
  CareersApplicationFormState,
  CareersApplication,
  CareersApplicationInput,
  CareersJob,
  GetCareersJobBySlugOptions,
  GetCareersJobsOptions,
} from "./types";

const JOB_LIST_FIELDS = [
  "id",
  "status",
  "title",
  "slug",
  "employment_type",
  "location_label",
  "summary",
  "published_at",
  "sort",
] as const;

const JOB_DETAIL_FIELDS = [
  "id",
  "status",
  "title",
  "slug",
  "employment_type",
  "location_label",
  "summary",
  "body",
  "published_at",
  "sort",
] as const;

/** Jobs sorted by manual order, then published date descending. */
export async function getCareersJobs(
  options: GetCareersJobsOptions = {},
): Promise<CareersJob[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.jobs) {
    queryFailed(
      "collections.jobs missing from lib/dkit/config — re-run `dkit add careers`",
    );
    return [];
  }
  const status = statusFilter(options.status);
  const limit = queryLimit(options.limit);
  try {
    return await client.request(
      readItems(collections.jobs, {
        filter: status,
        fields: [...JOB_LIST_FIELDS],
        sort: options.sort ?? ["sort", "-published_at"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
  } catch (err) {
    queryFailed(
      `getCareersJobs failed (collection=${collections.jobs})`,
      err,
    );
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
    queryFailed("collections.jobs missing from lib/dkit/config");
    return null;
  }
  const status = statusFilter(options.status);
  const filter = status
    ? { _and: [status, { slug: { _eq: slug } }] }
    : { slug: { _eq: slug } };
  try {
    const rows = await client.request(
      readItems(collections.jobs, {
        filter,
        fields: [...JOB_DETAIL_FIELDS],
        limit: 1,
      }),
    );
    return rows[0] ?? null;
  } catch (err) {
    queryFailed(
      `getCareersJobBySlug(${slug}) failed (collection=${collections.jobs})`,
      err,
    );
    return null;
  }
}

export async function getCareersJobById(
  id: string,
): Promise<CareersJob | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.jobs) return null;
  try {
    return await client.request(
      readItem(collections.jobs, id, {
        fields: [...JOB_DETAIL_FIELDS],
      }),
    );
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
});

/** Create a job application (inbox). Prefer submitCareersApplication from UI. */
export async function createCareersApplication(
  input: CareersApplicationInput,
): Promise<{ ok: true; id?: string } | { ok: false; error: string }> {
  const parsed = applicationSchema.safeParse(input);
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
  };
  const result = await createCareersApplication(raw);
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true };
}
