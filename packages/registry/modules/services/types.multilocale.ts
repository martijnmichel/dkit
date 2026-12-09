type SortField<T extends string> = T | `-${T}`;

export type DirectusFileRef = { id: string };

export type ServiceTranslation = {
  id: number;
  services_id?: string;
  languages_code?: string | { code?: string };
  title: string;
  slug: string;
  price_label?: string | null;
  summary?: string | null;
  body?: string | null;
};

export type ServiceRow = {
  id: string;
  status: "published" | "draft" | "archived";
  image?: string | DirectusFileRef | null;
  sort?: number | null;
  translations?: ServiceTranslation[] | null;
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
  status?: Service["status"] | null;
  limit?: number;
  sort?: Array<SortField<"sort" | "id" | "status">>;
  locale?: string;
};

export type GetServicesPageOptions = GetServicesOptions & {
  /** 1-based page index. Default `1`. */
  page?: number;
};

export type GetServiceBySlugOptions = {
  status?: Service["status"] | null;
  locale?: string;
};
/** Logical collections → SDK schema shapes (no folder keys). */
export type DirectusSchema = {
  services: ServiceRow[];
  services_translations: ServiceTranslation[];
};
