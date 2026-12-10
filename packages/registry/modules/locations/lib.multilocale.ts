import {
  queryFailed,
  getDirectus,
  readItem,
  readItems,
} from "@/lib/dkit/client";
import { collections } from "@/lib/dkit/config";
import { queryLimit, statusFilter } from "@/lib/dkit/helpers";
import {
  resolveLocale,
  translationsDeepFilter,
  withLocale,
} from "@/lib/dkit/i18n";
import type {
  GetLocationBySlugOptions,
  GetLocationsOptions,
  Location,
  LocationRow,
} from "./types.multilocale";

export type {
  GetLocationBySlugOptions,
  GetLocationsOptions,
  Location,
  LocationRow,
  LocationTranslation,
} from "./types.multilocale";

function flattenLocation(row: LocationRow, locale: string): Location {
  return (
    withLocale(row, locale, (r, t) => ({
      id: r.id,
      status: r.status,
      name: r.name,
      slug: r.slug,
      address_line: r.address_line ?? null,
      address_line_2: r.address_line_2 ?? null,
      city: r.city ?? null,
      region: r.region ?? null,
      postal_code: r.postal_code ?? null,
      country: r.country ?? null,
      phone: r.phone ?? null,
      email: r.email ?? null,
      hours: t?.hours ?? null,
      map_url: r.map_url ?? null,
      latitude: r.latitude ?? null,
      longitude: r.longitude ?? null,
      description: t?.description ?? null,
      sort: r.sort ?? null,
    })) ?? {
      id: row.id,
      status: row.status,
      name: row.name,
      slug: row.slug,
      address_line: row.address_line ?? null,
      address_line_2: row.address_line_2 ?? null,
      city: row.city ?? null,
      region: row.region ?? null,
      postal_code: row.postal_code ?? null,
      country: row.country ?? null,
      phone: row.phone ?? null,
      email: row.email ?? null,
      hours: null,
      map_url: row.map_url ?? null,
      latitude: row.latitude ?? null,
      longitude: row.longitude ?? null,
      description: null,
      sort: row.sort ?? null,
    }
  );
}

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
  "map_url",
  "latitude",
  "longitude",
  "sort",
  { translations: ["id", "languages_code", "description", "hours"] },
] as const;

export async function getLocations(
  options: GetLocationsOptions = {},
): Promise<Location[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.locations) {
    queryFailed("collections.locations missing — re-run `dkit add locations`");
    return [];
  }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.locations, {
        filter: status,
        deep: translationsDeepFilter(locale),
        fields: [...LOCATION_FIELDS],
        sort: options.sort ?? ["sort", "name"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as LocationRow[]).map((r) => flattenLocation(r, locale));
  } catch (err) {
    queryFailed(`getLocations failed`, err);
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
    queryFailed("collections.locations missing");
    return null;
  }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const filter = status
    ? { _and: [status, { slug: { _eq: slug } }] }
    : { slug: { _eq: slug } };
  try {
    const rows = await client.request(
      readItems(collections.locations, {
        filter,
        deep: translationsDeepFilter(locale),
        fields: [...LOCATION_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as LocationRow[])[0];
    return row ? flattenLocation(row, locale) : null;
  } catch (err) {
    queryFailed(`getLocationBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getLocationById(
  id: string,
  options: GetLocationBySlugOptions = {},
): Promise<Location | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.locations) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const row = await client.request(
      readItem(collections.locations, id, {
        deep: translationsDeepFilter(locale),
        fields: [...LOCATION_FIELDS],
      }),
    );
    return row ? flattenLocation(row as LocationRow, locale) : null;
  } catch (err) {
    queryFailed(`getLocationById(${id}) failed`, err);
    return null;
  }
}
