type SortField<T extends string> = T | `-${T}`;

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

/** Shared list/query options for location fetches. */
export type GetLocationsOptions = {
  /** Directus status filter. Default `"published"`. Pass `null` to skip. */
  status?: Location["status"] | null;
  limit?: number;
  sort?: Array<SortField<"sort" | "name" | "id" | "status" | "slug" | "city" | "country">>;
};

export type GetLocationBySlugOptions = {
  status?: Location["status"] | null;
};

/** Logical collections → SDK schema shapes (no folder keys). */
export type DirectusSchema = {
  locations: Location[];
};
