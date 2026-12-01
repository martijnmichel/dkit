import {
  aggregate,
  directusAssetUrl,
  directusFileId,
  queryFailed,
  getDirectus,
  readItem,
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
import type {
  DirectusFileRef,
  GetServiceBySlugOptions,
  GetServicesOptions,
  GetServicesPageOptions,
  Service,
} from "./types";

export type {
  DirectusFileRef,
  GetServiceBySlugOptions,
  GetServicesOptions,
  GetServicesPageOptions,
  Service,
} from "./types";
export type { Paginated } from "@/lib/dkit/helpers";

const SERVICE_LIST_FIELDS = [
  "id",
  "status",
  "title",
  "slug",
  "summary",
  "image",
  "price_label",
  "sort",
] as const;

const SERVICE_DETAIL_FIELDS = [
  "id",
  "status",
  "title",
  "slug",
  "summary",
  "body",
  "image",
  "price_label",
  "sort",
] as const;

export function serviceImageUrl(service: Service): string | null {
  const id = directusFileId(
    service.image as string | DirectusFileRef | null | undefined,
  );
  return id ? directusAssetUrl(id) : null;
}

/** Services sorted by manual order, then title. */
export async function getServices(
  options: GetServicesOptions = {},
): Promise<Service[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.services) {
    queryFailed(
      'collections.services missing from lib/dkit/config — re-run `dkit add services`',
    );
    return [];
  }
  const status = statusFilter(options.status);
  const filter = status;
  const limit = queryLimit(options.limit);
  try {
    return await client.request(
      readItems(collections.services, {
        filter,
        fields: [...SERVICE_LIST_FIELDS],
        sort: options.sort ?? ["sort", "title"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
  } catch (err) {
    queryFailed(
      `getServices failed (collection=${collections.services})`,
      err,
    );
    return [];
  }
}

/** Paginated services for infinite / load-more UIs. */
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
  const status = statusFilter(options.status);
  const sort = options.sort ?? ["sort", "title"];
  try {
    const [rows, countRows] = await Promise.all([
      client.request(
        readItems(collections.services, {
          filter: status,
          fields: [...SERVICE_LIST_FIELDS],
          sort,
          limit,
          page,
        }),
      ),
      client.request(
        aggregate(collections.services, {
          aggregate: { count: "*" },
          query: { filter: status },
        }),
      ),
    ]);
    return toPaginated(rows as Service[], page, limit, aggregateCount(countRows));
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
    queryFailed("collections.services missing from lib/dkit/config");
    return null;
  }
  const status = statusFilter(options.status);
  const filter = status
    ? { _and: [status, { slug: { _eq: slug } }] }
    : { slug: { _eq: slug } };
  try {
    const rows = await client.request(
      readItems(collections.services, {
        filter,
        fields: [...SERVICE_DETAIL_FIELDS],
        limit: 1,
      }),
    );
    return rows[0] ?? null;
  } catch (err) {
    queryFailed(
      `getServiceBySlug(${slug}) failed (collection=${collections.services})`,
      err,
    );
    return null;
  }
}

export async function getServiceById(id: string): Promise<Service | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.services) return null;
  try {
    return await client.request(
      readItem(collections.services, id, {
        fields: [...SERVICE_DETAIL_FIELDS],
      }),
    );
  } catch (err) {
    queryFailed(`getServiceById(${id}) failed`, err);
    return null;
  }
}
