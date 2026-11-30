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
  status?: string | null;
  limit?: number;
  sort?: string[];
};

export type GetProjectBySlugOptions = {
  status?: string | null;
};
