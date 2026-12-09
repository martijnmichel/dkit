type SortField<T extends string> = T | `-${T}`;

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
  status?: Service["status"] | null;
  limit?: number;
  sort?: Array<SortField<"sort" | "id" | "status">>;
};

export type GetServicesPageOptions = GetServicesOptions & {
  /** 1-based page index. Default `1`. */
  page?: number;
};

export type GetServiceBySlugOptions = {
  status?: Service["status"] | null;
};
/** Logical collections → SDK schema shapes (no folder keys). */
export type DirectusSchema = {
  services: Service[];
};
