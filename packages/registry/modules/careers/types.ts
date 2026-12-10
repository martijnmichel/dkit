type SortField<T extends string> = T | `-${T}`;

export type CareersJob = {
  id: string;
  status: "published" | "draft" | "archived";
  title: string;
  slug: string;
  employment_type?: "full-time" | "part-time" | "contract" | "internship" | null;
  location_label?: string | null;
  summary?: string | null;
  body?: string | null;
  published_at?: string | null;
  sort?: number | null;
};

export type CareersApplication = {
  id: string;
  status: "new" | "read" | "archived";
  name: string;
  email: string;
  phone?: string | null;
  linkedin_url?: string | null;
  message?: string | null;
  job?: string | null;
  created_at?: string | null;
};

export type CareersApplicationInput = {
  name: string;
  email: string;
  phone?: string | null;
  linkedin_url?: string | null;
  message?: string | null;
  job?: string | null;
};

export type CareersApplicationFormState = {
  ok: boolean;
  error?: string;
};

export type GetCareersJobsOptions = {
  /** Directus status filter. Default `"published"`. Pass `null` to skip. */
  status?: CareersJob["status"] | null;
  limit?: number;
  sort?: Array<SortField<"sort" | "id" | "status" | "published_at">>;
};

export type GetCareersJobBySlugOptions = {
  status?: CareersJob["status"] | null;
};

/** Logical collections → SDK schema shapes (no folder keys). */
export type DirectusSchema = {
  jobs: CareersJob[];
  job_applications: CareersApplication[];
};
