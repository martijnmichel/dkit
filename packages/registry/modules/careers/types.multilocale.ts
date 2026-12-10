type SortField<T extends string> = T | `-${T}`;

export type CareersJobTranslation = {
  id: number;
  jobs_id?: string;
  languages_code?: string | { code?: string };
  title: string;
  slug: string;
  location_label?: string | null;
  summary?: string | null;
  body?: string | null;
};

export type CareersJobRow = {
  id: string;
  status: "published" | "draft" | "archived";
  employment_type?: "full-time" | "part-time" | "contract" | "internship" | null;
  published_at?: string | null;
  sort?: number | null;
  translations?: CareersJobTranslation[] | null;
};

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
  locale?: string | null;
};

export type CareersApplicationInput = {
  name: string;
  email: string;
  phone?: string | null;
  linkedin_url?: string | null;
  message?: string | null;
  job?: string | null;
  locale?: string | null;
};

export type CareersApplicationFormState = {
  ok: boolean;
  error?: string;
};

export type GetCareersJobsOptions = {
  status?: CareersJob["status"] | null;
  limit?: number;
  sort?: Array<SortField<"sort" | "id" | "status" | "published_at">>;
  locale?: string;
};

export type GetCareersJobBySlugOptions = {
  status?: CareersJob["status"] | null;
  locale?: string;
};

/** Logical collections → SDK schema shapes (no folder keys). */
export type DirectusSchema = {
  jobs: CareersJobRow[];
  jobs_translations: CareersJobTranslation[];
  job_applications: CareersApplication[];
};
