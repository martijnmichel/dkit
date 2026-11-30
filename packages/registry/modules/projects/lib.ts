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
  GetProjectBySlugOptions,
  GetProjectsOptions,
  Project,
} from "./types";

export type {
  DirectusFileRef,
  GetProjectBySlugOptions,
  GetProjectsOptions,
  Project,
} from "./types";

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

function statusFilter(status: string | null | undefined) {
  if (status === null) return undefined;
  return { status: { _eq: status ?? "published" } };
}

function queryLimit(limit: number | undefined): number | undefined {
  return typeof limit === "number" && Number.isFinite(limit) ? limit : undefined;
}

/** Projects sorted by manual order, then newest completion, then title. */
export async function getProjects(
  options: GetProjectsOptions = {},
): Promise<Project[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.projects) {
    dkitQueryFailed(
      'collections.projects missing from lib/dkit/config — re-run `dkit add projects`',
    );
    return [];
  }
  const status = statusFilter(options.status);
  const and: Record<string, unknown>[] = [];
  if (status) and.push(status);
  const limit = queryLimit(options.limit);
  try {
    return await client.request(
      readItems(collections.projects, {
        filter: and.length ? { _and: and } : undefined,
        fields: [...PROJECT_LIST_FIELDS],
        sort: options.sort ?? ["sort", "-completed_on", "title"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
  } catch (err) {
    dkitQueryFailed(
      `getProjects failed (collection=${collections.projects})`,
      err,
    );
    return [];
  }
}

export async function getProjectBySlug(
  slug: string,
  options: GetProjectBySlugOptions = {},
): Promise<Project | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.projects) {
    dkitQueryFailed("collections.projects missing from lib/dkit/config");
    return null;
  }
  const status = statusFilter(options.status);
  const and: Record<string, unknown>[] = [{ slug: { _eq: slug } }];
  if (status) and.unshift(status);
  try {
    const rows = await client.request(
      readItems(collections.projects, {
        filter: { _and: and },
        fields: [...PROJECT_DETAIL_FIELDS],
        limit: 1,
      }),
    );
    return rows[0] ?? null;
  } catch (err) {
    dkitQueryFailed(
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
    dkitQueryFailed(`getProjectById(${id}) failed`, err);
    return null;
  }
}
