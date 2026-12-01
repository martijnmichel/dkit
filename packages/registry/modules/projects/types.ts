type DkitSortField<T extends string> = T | `-${T}`;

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
  sort?: Array<DkitSortField<"sort" | "completed_on" | "id" | "status">>;
};

export type GetProjectBySlugOptions = {
  status?: Project["status"] | null;
};
