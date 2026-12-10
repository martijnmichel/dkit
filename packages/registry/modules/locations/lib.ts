import {
  queryFailed,
  getDirectus,
  readItem,
  readItems,
} from "@/lib/dkit/client";
import { collections } from "@/lib/dkit/config";
import { queryLimit, statusFilter } from "@/lib/dkit/helpers";
import type {
  GetLocationBySlugOptions,
  GetLocationsOptions,
  Location,
} from "./types";

export type {
  GetLocationBySlugOptions,
  GetLocationsOptions,
  Location,
} from "./types";

const LOCATION_FIELDS = [
  "id",
  "status",
  "name",
  "slug",
  "address_line",
  "address_line_2",
  "city",
  "region",
  "postal_code",
  "country",
  "phone",
  "email",
  "hours",
  "map_url",
  "latitude",
  "longitude",
  "description",
  "sort",
] as const;

/** Locations, sorted by manual sort then name. Defaults to status=published. */
export async function getLocations(
  options: GetLocationsOptions = {},
): Promise<Location[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.locations) {
    queryFailed(
      "collections.locations missing from lib/dkit/config — re-run `dkit add locations`",
    );
    return [];
  }
  const status = statusFilter(options.status);
  const limit = queryLimit(options.limit);
  try {
    return await client.request(
      readItems(collections.locations, {
        filter: status,
        fields: [...LOCATION_FIELDS],
        sort: options.sort ?? ["sort", "name"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
  } catch (err) {
    queryFailed(
      `getLocations failed (collection=${collections.locations})`,
      err,
    );
    return [];
  }
}

export async function getLocationBySlug(
  slug: string,
  options: GetLocationBySlugOptions = {},
): Promise<Location | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.locations) {
    queryFailed("collections.locations missing from lib/dkit/config");
    return null;
  }
  const status = statusFilter(options.status);
  const filter = status
    ? { _and: [status, { slug: { _eq: slug } }] }
    : { slug: { _eq: slug } };
  try {
    const rows = await client.request(
      readItems(collections.locations, {
        filter,
        fields: [...LOCATION_FIELDS],
        limit: 1,
      }),
    );
    return rows[0] ?? null;
  } catch (err) {
    queryFailed(
      `getLocationBySlug(${slug}) failed (collection=${collections.locations})`,
      err,
    );
    return null;
  }
}

export async function getLocationById(
  id: string,
): Promise<Location | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.locations) return null;
  try {
    return await client.request(
      readItem(collections.locations, id, {
        fields: [...LOCATION_FIELDS],
      }),
    );
  } catch (err) {
    queryFailed(`getLocationById(${id}) failed`, err);
    return null;
  }
}
