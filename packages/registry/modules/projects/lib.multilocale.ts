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
  GetProjectBySlugOptions,
  GetProjectsOptions,
  GetProjectsPageOptions,
  Project,
  ProjectRow,
} from "./types.multilocale";

export type {
  DirectusFileRef,
  GetProjectBySlugOptions,
  GetProjectsOptions,
  GetProjectsPageOptions,
  Project,
  ProjectRow,
  ProjectTranslation,
} from "./types.multilocale";
export type { Paginated } from "@/lib/dkit/helpers";

function flattenProject(row: ProjectRow, locale: string): Project | null {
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
      featured_image: r.featured_image,
      client: r.client ?? null,
      location: t.location ?? null,
      completed_on: r.completed_on ?? null,
      sort: r.sort ?? null,
    }),
    { required: ["title", "slug"] },
  );
}

const PROJECT_LIST_FIELDS = [
  "id",
  "status",
  "featured_image",
  "client",
  "completed_on",
  "sort",
  {
    translations: [
      "id",
      "languages_code",
      "title",
      "slug",
      "summary",
      "location",
    ],
  },
] as const;
const PROJECT_DETAIL_FIELDS = [
  "id",
  "status",
  "featured_image",
  "client",
  "completed_on",
  "sort",
  {
    translations: [
      "id",
      "languages_code",
      "title",
      "slug",
      "summary",
      "location",
      "body",
    ],
  },
] as const;

export function projectImageUrl(project: Project): string | null {
  const id = directusFileId(
    project.featured_image as string | DirectusFileRef | null | undefined,
  );
  return id ? directusAssetUrl(id) : null;
}

export async function getProjects(
  options: GetProjectsOptions = {},
): Promise<Project[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.projects) {
    queryFailed("collections.projects missing — re-run `dkit add projects`");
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
      readItems(collections.projects, {
        filter,
        deep: translationsDeepFilter(locale),
        fields: [...PROJECT_LIST_FIELDS],
        sort: options.sort ?? ["sort", "-completed_on"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as ProjectRow[])
      .map((r) => flattenProject(r, locale))
      .filter((p): p is Project => p != null);
  } catch (err) {
    queryFailed(`getProjects failed`, err);
    return [];
  }
}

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
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const filter = status
    ? { _and: [status, requireLocaleTranslation(locale)] }
    : requireLocaleTranslation(locale);
  const sort = options.sort ?? ["sort", "-completed_on"];
  try {
    const [rows, countRows] = await Promise.all([
      client.request(
        readItems(collections.projects, {
          filter,
          deep: translationsDeepFilter(locale),
          fields: [...PROJECT_LIST_FIELDS],
          sort,
          limit,
          page,
        }),
      ),
      client.request(
        aggregate(collections.projects, {
          aggregate: { count: "*" },
          query: { filter },
        }),
      ),
    ]);
    const data = (rows as ProjectRow[])
      .map((r) => flattenProject(r, locale))
      .filter((p): p is Project => p != null);
    return toPaginated(data, page, limit, aggregateCount(countRows));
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
    queryFailed("collections.projects missing");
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
      readItems(collections.projects, {
        filter,
        deep: translationsDeepFilter(locale),
        fields: [...PROJECT_DETAIL_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as ProjectRow[])[0];
    return row ? flattenProject(row, locale) : null;
  } catch (err) {
    queryFailed(`getProjectBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getProjectById(
  id: string,
  options: GetProjectBySlugOptions = {},
): Promise<Project | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.projects) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const rows = await client.request(
      readItems(collections.projects, {
        filter: { _and: [{ id: { _eq: id } }, requireLocaleTranslation(locale)] },
        deep: translationsDeepFilter(locale),
        fields: [...PROJECT_DETAIL_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as ProjectRow[])[0];
    return row ? flattenProject(row, locale) : null;
  } catch (err) {
    queryFailed(`getProjectById(${id}) failed`, err);
    return null;
  }
}
