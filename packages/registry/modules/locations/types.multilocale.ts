type SortField<T extends string> = T | `-${T}`;

export type LocationTranslation = {
  id: number;
  locations_id?: string;
  languages_code?: string | { code?: string };
  description?: string | null;
  hours?: string | null;
};

export type LocationRow = {
  id: string;
  status: "published" | "draft" | "archived";
  name: string;
  slug: string;
  address_line?: string | null;
  address_line_2?: string | null;
  city?: string | null;
  region?: string | null;
  postal_code?: string | null;
  country?: string | null;
  phone?: string | null;
  email?: string | null;
  map_url?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  sort?: number | null;
  translations?: LocationTranslation[] | null;
};

export type Location = {
  id: string;
  status: "published" | "draft" | "archived";
  name: string;
  slug: string;
  address_line?: string | null;
  address_line_2?: string | null;
  city?: string | null;
  region?: string | null;
  postal_code?: string | null;
  country?: string | null;
  phone?: string | null;
  email?: string | null;
  hours?: string | null;
  map_url?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  description?: string | null;
  sort?: number | null;
};

export type GetLocationsOptions = {
  status?: Location["status"] | null;
  limit?: number;
  sort?: Array<SortField<"sort" | "name" | "id" | "status" | "slug" | "city" | "country">>;
  locale?: string;
};

export type GetLocationBySlugOptions = {
  status?: Location["status"] | null;
  locale?: string;
};

/** Logical collections → SDK schema shapes (no folder keys). */
export type DirectusSchema = {
  locations: LocationRow[];
  locations_translations: LocationTranslation[];
};
