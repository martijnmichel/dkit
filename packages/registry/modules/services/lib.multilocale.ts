import {
  directusAssetUrl,
  directusFileId,
  dkitQueryFailed,
  getDirectus,
  readItems,
} from "@/lib/dkit/client";
import { collections } from "@/lib/dkit/config";
import { queryLimit, statusFilter } from "@/lib/dkit/helpers";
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
  Service,
  ServiceRow,
} from "./types.multilocale";

export type {
  DirectusFileRef,
  GetServiceBySlugOptions,
  GetServicesOptions,
  Service,
  ServiceRow,
  ServiceTranslation,
} from "./types.multilocale";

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
    dkitQueryFailed("collections.services missing — re-run `dkit add services`");
    return [];
  }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const and: object[] = [requireLocaleTranslation(locale)];
  if (status) and.unshift(status);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.services, {
        filter: { _and: and },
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
    dkitQueryFailed(`getServices failed`, err);
    return [];
  }
}

export async function getServiceBySlug(
  slug: string,
  options: GetServiceBySlugOptions = {},
): Promise<Service | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.services) {
    dkitQueryFailed("collections.services missing");
    return null;
  }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const and: object[] = [
    {
      translations: {
        _and: [
          { languages_code: { _eq: locale } },
          { slug: { _eq: slug } },
          { title: { _nempty: true } },
        ],
      },
    },
  ];
  if (status) and.unshift(status);
  try {
    const rows = await client.request(
      readItems(collections.services, {
        filter: { _and: and },
        deep: translationsDeepFilter(locale),
        fields: [...SERVICE_DETAIL_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as ServiceRow[])[0];
    return row ? flattenService(row, locale) : null;
  } catch (err) {
    dkitQueryFailed(`getServiceBySlug(${slug}) failed`, err);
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
        filter: {
          _and: [{ id: { _eq: id } }, requireLocaleTranslation(locale)],
        },
        deep: translationsDeepFilter(locale),
        fields: [...SERVICE_DETAIL_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as ServiceRow[])[0];
    return row ? flattenService(row, locale) : null;
  } catch (err) {
    dkitQueryFailed(`getServiceById(${id}) failed`, err);
    return null;
  }
}
