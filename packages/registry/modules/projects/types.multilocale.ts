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
  status?: string | null;
  limit?: number;
  sort?: string[];
  locale?: string;
};

export type GetProjectBySlugOptions = {
  status?: string | null;
  locale?: string;
};
