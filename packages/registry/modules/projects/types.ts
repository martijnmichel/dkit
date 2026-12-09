type SortField<T extends string> = T | `-${T}`;

export type DirectusFileRef = {
  id: string;
};

export type Project = {
  id: string;
  status: "published" | "draft" | "archived";
  title: string;
  slug: string;
  summary?: string | null;
  body?: string | null;
  featured_image?: string | DirectusFileRef | null;
  client?: string | null;
  location?: string | null;
  completed_on?: string | null;
  sort?: number | null;
};

export type GetProjectsOptions = {
  /** Directus status filter. Default `"published"`. Pass `null` to skip. */
  status?: Project["status"] | null;
  limit?: number;
  sort?: Array<SortField<"sort" | "completed_on" | "id" | "status">>;
};

export type GetProjectsPageOptions = GetProjectsOptions & {
  /** 1-based page index. Default `1`. */
  page?: number;
};

export type GetProjectBySlugOptions = {
  status?: Project["status"] | null;
};
/** Logical collections → SDK schema shapes (no folder keys). */
export type DirectusSchema = {
  projects: Project[];
};
