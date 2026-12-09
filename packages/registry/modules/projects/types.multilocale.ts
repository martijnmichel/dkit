type SortField<T extends string> = T | `-${T}`;

export type DirectusFileRef = { id: string };

export type ProjectTranslation = {
  id: number;
  projects_id?: string;
  languages_code?: string | { code?: string };
  title: string;
  slug: string;
  summary?: string | null;
  location?: string | null;
  body?: string | null;
};

export type ProjectRow = {
  id: string;
  status: "published" | "draft" | "archived";
  featured_image?: string | DirectusFileRef | null;
  client?: string | null;
  completed_on?: string | null;
  sort?: number | null;
  translations?: ProjectTranslation[] | null;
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
  status?: Project["status"] | null;
  limit?: number;
  sort?: Array<SortField<"sort" | "completed_on" | "id" | "status">>;
  locale?: string;
};

export type GetProjectsPageOptions = GetProjectsOptions & {
  /** 1-based page index. Default `1`. */
  page?: number;
};

export type GetProjectBySlugOptions = {
  status?: Project["status"] | null;
  locale?: string;
};
/** Logical collections → SDK schema shapes (no folder keys). */
export type DirectusSchema = {
  projects: ProjectRow[];
  projects_translations: ProjectTranslation[];
};
