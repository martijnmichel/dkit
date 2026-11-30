import {
  directusAssetUrl,
  directusFileId,
  dkitQueryFailed,
  getDirectus,
  readItem,
  readItems,
} from "@/lib/dkit/client";
import { collections } from "@/lib/dkit/config";
import type {
  DirectusFileRef,
  GetServiceBySlugOptions,
  GetServicesOptions,
  Service,
} from "./types";

export type {
  DirectusFileRef,
  GetServiceBySlugOptions,
  GetServicesOptions,
  Service,
} from "./types";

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

function statusFilter(status: string | null | undefined) {
  if (status === null) return undefined;
  return { status: { _eq: status ?? "published" } };
}

function queryLimit(limit: number | undefined): number | undefined {
  return typeof limit === "number" && Number.isFinite(limit) ? limit : undefined;
}

/** Services sorted by manual order, then title. */
export async function getServices(
  options: GetServicesOptions = {},
): Promise<Service[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.services) {
    dkitQueryFailed(
      'collections.services missing from lib/dkit/config — re-run `dkit add services`',
    );
    return [];
  }
  const status = statusFilter(options.status);
  const and: Record<string, unknown>[] = [];
  if (status) and.push(status);
  const limit = queryLimit(options.limit);
  try {
    return await client.request(
      readItems(collections.services, {
        filter: and.length ? { _and: and } : undefined,
        fields: [...SERVICE_LIST_FIELDS],
        sort: options.sort ?? ["sort", "title"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
  } catch (err) {
    dkitQueryFailed(
      `getServices failed (collection=${collections.services})`,
      err,
    );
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
    dkitQueryFailed("collections.services missing from lib/dkit/config");
    return null;
  }
  const status = statusFilter(options.status);
  const and: Record<string, unknown>[] = [{ slug: { _eq: slug } }];
  if (status) and.unshift(status);
  try {
    const rows = await client.request(
      readItems(collections.services, {
        filter: { _and: and },
        fields: [...SERVICE_DETAIL_FIELDS],
        limit: 1,
      }),
    );
    return rows[0] ?? null;
  } catch (err) {
    dkitQueryFailed(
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
    dkitQueryFailed(`getServiceById(${id}) failed`, err);
    return null;
  }
}
