export type DirectusFileRef = {
  id: string;
};

export type Service = {
  id: string;
  status: "published" | "draft" | "archived";
  title: string;
  slug: string;
  summary?: string | null;
  body?: string | null;
  image?: string | DirectusFileRef | null;
  price_label?: string | null;
  sort?: number | null;
};

export type GetServicesOptions = {
  /** Directus status filter. Default `"published"`. Pass `null` to skip. */
  status?: string | null;
  limit?: number;
  sort?: string[];
};

export type GetServiceBySlugOptions = {
  status?: string | null;
};
