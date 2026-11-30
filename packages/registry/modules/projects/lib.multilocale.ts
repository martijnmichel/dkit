import {
  directusAssetUrl,
  directusFileId,
  dkitQueryFailed,
  getDirectus,
  readItem,
  readItems,
} from "@/lib/dkit/client";
import { collections } from "@/lib/dkit/config";
import {
  isUsableTranslation,
  pickTranslation,
  requireLocaleTranslation,
  resolveLocale,
  translationsDeepFilter,
} from "@/lib/dkit/i18n";
import type { DirectusFileRef, GetProjectBySlugOptions, GetProjectsOptions, Project, ProjectTranslation } from "./types";

export type { DirectusFileRef, GetProjectBySlugOptions, GetProjectsOptions, Project, ProjectTranslation } from "./types";

function flattenProject(row: Record<string, unknown>, locale: string): Project | null {
  const trans = pickTranslation(row.translations as ProjectTranslation[] | undefined, locale);
  if (!isUsableTranslation(trans)) return null;

  return {
    id: row.id as string,
    status: row.status as Project["status"],
    title: trans!.title!,
    slug: trans!.slug!,
    summary: trans?.summary ?? null,
    body: trans?.body ?? null,
    featured_image: row.featured_image as Project["featured_image"],
    client: (row.client as string | null) ?? null,
    location: trans?.location ?? null,
    completed_on: (row.completed_on as string | null) ?? null,
    sort: (row.sort as number | null) ?? null,
  };
}

const PROJECT_LIST_FIELDS = ["id", "status", "featured_image", "client", "completed_on", "sort", { translations: ["id", "languages_code", "title", "slug", "summary", "location"] }] as const;
const PROJECT_DETAIL_FIELDS = ["id", "status", "featured_image", "client", "completed_on", "sort", { translations: ["id", "languages_code", "title", "slug", "summary", "location", "body"] }] as const;

export function projectImageUrl(project: Project): string | null {
  const id = directusFileId(project.featured_image as string | DirectusFileRef | null | undefined);
  return id ? directusAssetUrl(id) : null;
}

function statusFilter(s: string | null | undefined) { if (s === null) return undefined; return { status: { _eq: s ?? "published" } }; }
function queryLimit(l: number | undefined) { return typeof l === "number" && Number.isFinite(l) ? l : undefined; }

export async function getProjects(options: GetProjectsOptions = {}): Promise<Project[]> {
  const client = getDirectus(); if (!client) return [];
  if (!collections.projects) { dkitQueryFailed('collections.projects missing — re-run `dkit add projects`'); return []; }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const and: Record<string, unknown>[] = [requireLocaleTranslation(locale)];
  if (status) and.unshift(status);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(readItems(collections.projects, {
      filter: { _and: and },
      deep: translationsDeepFilter(locale),
      fields: [...PROJECT_LIST_FIELDS], sort: options.sort ?? ["sort", "-completed_on", "title"],
      ...(limit !== undefined ? { limit } : {}),
    }));
    return (rows as Record<string, unknown>[])
      .map((r) => flattenProject(r, locale))
      .filter((p): p is Project => p != null);
  } catch (err) { dkitQueryFailed(`getProjects failed`, err); return []; }
}

export async function getProjectBySlug(slug: string, options: GetProjectBySlugOptions = {}): Promise<Project | null> {
  const client = getDirectus(); if (!client) return null;
  if (!collections.projects) { dkitQueryFailed("collections.projects missing"); return null; }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const and: Record<string, unknown>[] = [{
    translations: {
      _and: [
        { languages_code: { _eq: locale } },
        { slug: { _eq: slug } },
        { title: { _nempty: true } },
      ],
    },
  }];
  if (status) and.unshift(status);
  try {
    const rows = await client.request(readItems(collections.projects, {
      filter: { _and: and },
      deep: translationsDeepFilter(locale),
      fields: [...PROJECT_DETAIL_FIELDS],
      limit: 1,
    }));
    const row = (rows as Record<string, unknown>[])[0]; return row ? flattenProject(row, locale) : null;
  } catch (err) { dkitQueryFailed(`getProjectBySlug(${slug}) failed`, err); return null; }
}

export async function getProjectById(id: string, options: GetProjectBySlugOptions = {}): Promise<Project | null> {
  const client = getDirectus(); if (!client) return null; if (!collections.projects) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const rows = await client.request(readItems(collections.projects, {
      filter: {
        _and: [{ id: { _eq: id } }, requireLocaleTranslation(locale)],
      },
      deep: translationsDeepFilter(locale),
      fields: [...PROJECT_DETAIL_FIELDS],
      limit: 1,
    }));
    const row = (rows as Record<string, unknown>[])[0];
    return row ? flattenProject(row as Record<string, unknown>, locale) : null;
  } catch (err) { dkitQueryFailed(`getProjectById(${id}) failed`, err); return null; }
}
