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
  GetProjectBySlugOptions,
  GetProjectsOptions,
  GetProjectsPageOptions,
  Project,
} from "./types";

export type {
  DirectusFileRef,
  GetProjectBySlugOptions,
  GetProjectsOptions,
  GetProjectsPageOptions,
  Project,
} from "./types";
export type { Paginated } from "@/lib/dkit/helpers";

const PROJECT_LIST_FIELDS = [
  "id",
  "status",
  "title",
  "slug",
  "summary",
  "featured_image",
  "client",
  "location",
  "completed_on",
  "sort",
] as const;

const PROJECT_DETAIL_FIELDS = [
  "id",
  "status",
  "title",
  "slug",
  "summary",
  "body",
  "featured_image",
  "client",
  "location",
  "completed_on",
  "sort",
] as const;

export function projectImageUrl(project: Project): string | null {
  const id = directusFileId(
    project.featured_image as string | DirectusFileRef | null | undefined,
  );
  return id ? directusAssetUrl(id) : null;
}

/** Projects sorted by manual order, then newest completion, then title. */
export async function getProjects(
  options: GetProjectsOptions = {},
): Promise<Project[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.projects) {
    queryFailed(
      'collections.projects missing from lib/dkit/config — re-run `dkit add projects`',
    );
    return [];
  }
  const status = statusFilter(options.status);
  const filter = status;
  const limit = queryLimit(options.limit);
  try {
    return await client.request(
      readItems(collections.projects, {
        filter,
        fields: [...PROJECT_LIST_FIELDS],
        sort: options.sort ?? ["sort", "-completed_on", "title"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
  } catch (err) {
    queryFailed(
      `getProjects failed (collection=${collections.projects})`,
      err,
    );
    return [];
  }
}

/** Paginated projects for infinite / load-more UIs. */
export async function getProjectsPage(
  options: GetProjectsPageOptions = {},
): Promise<Paginated<Project>> {
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.max(1, options.limit ?? DEFAULT_PAGE_SIZE);
  const empty = toPaginated<Project>([], page, limit, 0);
  const client = getDirectus();
  if (!client) return empty;
  if (!collections.projects) {
    queryFailed("collections.projects missing — re-run `dkit add projects`");
    return empty;
  }
  const status = statusFilter(options.status);
  const sort = options.sort ?? ["sort", "-completed_on", "title"];
  try {
    const [rows, countRows] = await Promise.all([
      client.request(
        readItems(collections.projects, {
          filter: status,
          fields: [...PROJECT_LIST_FIELDS],
          sort,
          limit,
          page,
        }),
      ),
      client.request(
        aggregate(collections.projects, {
          aggregate: { count: "*" },
          query: { filter: status },
        }),
      ),
    ]);
    return toPaginated(rows as Project[], page, limit, aggregateCount(countRows));
  } catch (err) {
    queryFailed(`getProjectsPage failed`, err);
    return empty;
  }
}

export async function getProjectBySlug(
  slug: string,
  options: GetProjectBySlugOptions = {},
): Promise<Project | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.projects) {
    queryFailed("collections.projects missing from lib/dkit/config");
    return null;
  }
  const status = statusFilter(options.status);
  const filter = status
    ? { _and: [status, { slug: { _eq: slug } }] }
    : { slug: { _eq: slug } };
  try {
    const rows = await client.request(
      readItems(collections.projects, {
        filter,
        fields: [...PROJECT_DETAIL_FIELDS],
        limit: 1,
      }),
    );
    return rows[0] ?? null;
  } catch (err) {
    queryFailed(
      `getProjectBySlug(${slug}) failed (collection=${collections.projects})`,
      err,
    );
    return null;
  }
}

export async function getProjectById(id: string): Promise<Project | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.projects) return null;
  try {
    return await client.request(
      readItem(collections.projects, id, {
        fields: [...PROJECT_DETAIL_FIELDS],
      }),
    );
  } catch (err) {
    queryFailed(`getProjectById(${id}) failed`, err);
    return null;
  }
}
