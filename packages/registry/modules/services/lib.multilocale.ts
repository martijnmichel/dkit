import {
  aggregate,
  directusAssetUrl,
  directusFileId,
  queryFailed,
  getDirectus,
  readItems,
} from "@/lib/dkit/client";
import { collections } from "@/lib/dkit/config";
import {
  aggregateCount,
  DEFAULT_PAGE_SIZE,
  queryLimit,
  statusFilter,
  toPaginated,
  type Paginated,
} from "@/lib/dkit/helpers";
import {
  requireLocaleTranslation,
  resolveLocale,
  translationsDeepFilter,
  withLocale,
} from "@/lib/dkit/i18n";
import type {
  DirectusFileRef,
  GetServiceBySlugOptions,
  GetServicesOptions,
  GetServicesPageOptions,
  Service,
  ServiceRow,
} from "./types.multilocale";

export type {
  DirectusFileRef,
  GetServiceBySlugOptions,
  GetServicesOptions,
  GetServicesPageOptions,
  Service,
  ServiceRow,
  ServiceTranslation,
} from "./types.multilocale";
export type { Paginated } from "@/lib/dkit/helpers";

function flattenService(row: ServiceRow, locale: string): Service | null {
  return withLocale(
    row,
    locale,
    (r, t) => ({
      id: r.id,
      status: r.status,
      title: t.title,
      slug: t.slug,
      summary: t.summary ?? null,
      body: t.body ?? null,
      image: r.image,
      price_label: t.price_label ?? null,
      sort: r.sort ?? null,
    }),
    { required: ["title", "slug"] },
  );
}

const SERVICE_LIST_FIELDS = [
  "id",
  "status",
  "image",
  "sort",
  {
    translations: [
      "id",
      "languages_code",
      "title",
      "slug",
      "price_label",
      "summary",
    ],
  },
] as const;
const SERVICE_DETAIL_FIELDS = [
  "id",
  "status",
  "image",
  "sort",
  {
    translations: [
      "id",
      "languages_code",
      "title",
      "slug",
      "price_label",
      "summary",
      "body",
    ],
  },
] as const;

export function serviceImageUrl(service: Service): string | null {
  const id = directusFileId(
    service.image as string | DirectusFileRef | null | undefined,
  );
  return id ? directusAssetUrl(id) : null;
}

export async function getServices(
  options: GetServicesOptions = {},
): Promise<Service[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.services) {
    queryFailed("collections.services missing — re-run `dkit add services`");
    return [];
  }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const filter = status
    ? { _and: [status, requireLocaleTranslation(locale)] }
    : requireLocaleTranslation(locale);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.services, {
        filter,
        deep: translationsDeepFilter(locale),
        fields: [...SERVICE_LIST_FIELDS],
        sort: options.sort ?? ["sort"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as ServiceRow[])
      .map((r) => flattenService(r, locale))
      .filter((s): s is Service => s != null);
  } catch (err) {
    queryFailed(`getServices failed`, err);
    return [];
  }
}

export async function getServicesPage(
  options: GetServicesPageOptions = {},
): Promise<Paginated<Service>> {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.max(1, options.limit ?? DEFAULT_PAGE_SIZE);
  const empty = toPaginated<Service>([], page, limit, 0);
  const client = getDirectus();
  if (!client) return empty;
  if (!collections.services) {
    queryFailed("collections.services missing — re-run `dkit add services`");
    return empty;
  }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const filter = status
    ? { _and: [status, requireLocaleTranslation(locale)] }
    : requireLocaleTranslation(locale);
  const sort = options.sort ?? ["sort"];
  try {
    const [rows, countRows] = await Promise.all([
      client.request(
        readItems(collections.services, {
          filter,
          deep: translationsDeepFilter(locale),
          fields: [...SERVICE_LIST_FIELDS],
          sort,
          limit,
          page,
        }),
      ),
      client.request(
        aggregate(collections.services, {
          aggregate: { count: "*" },
          query: { filter },
        }),
      ),
    ]);
    const data = (rows as ServiceRow[])
      .map((r) => flattenService(r, locale))
      .filter((s): s is Service => s != null);
    return toPaginated(data, page, limit, aggregateCount(countRows));
  } catch (err) {
    queryFailed(`getServicesPage failed`, err);
    return empty;
  }
}

export async function getServiceBySlug(
  slug: string,
  options: GetServiceBySlugOptions = {},
): Promise<Service | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.services) {
    queryFailed("collections.services missing");
    return null;
  }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const bySlug = {
    translations: {
      _and: [
        { languages_code: { _eq: locale } },
        { slug: { _eq: slug } },
        { title: { _nempty: true } },
      ],
    },
  };
  const filter = status ? { _and: [status, bySlug] } : bySlug;
  try {
    const rows = await client.request(
      readItems(collections.services, {
        filter,
        deep: translationsDeepFilter(locale),
        fields: [...SERVICE_DETAIL_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as ServiceRow[])[0];
    return row ? flattenService(row, locale) : null;
  } catch (err) {
    queryFailed(`getServiceBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getServiceById(
  id: string,
  options: GetServiceBySlugOptions = {},
): Promise<Service | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.services) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const rows = await client.request(
      readItems(collections.services, {
        filter: { _and: [{ id: { _eq: id } }, requireLocaleTranslation(locale)] },
        deep: translationsDeepFilter(locale),
        fields: [...SERVICE_DETAIL_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as ServiceRow[])[0];
    return row ? flattenService(row, locale) : null;
  } catch (err) {
    queryFailed(`getServiceById(${id}) failed`, err);
    return null;
  }
}
