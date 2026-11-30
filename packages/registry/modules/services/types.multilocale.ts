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
  status?: string | null;
  limit?: number;
  sort?: string[];
  locale?: string;
};

export type GetServiceBySlugOptions = {
  status?: string | null;
  locale?: string;
};
