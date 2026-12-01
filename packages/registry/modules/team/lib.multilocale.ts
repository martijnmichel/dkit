import {
  directusAssetUrl,
  directusFileId,
  dkitQueryFailed,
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
  GetTeamMemberBySlugOptions,
  GetTeamMembersOptions,
  TeamMember,
  TeamMemberRow,
} from "./types.multilocale";

export type {
  DirectusFileRef,
  GetTeamMemberBySlugOptions,
  GetTeamMembersOptions,
  TeamMember,
  TeamMemberRow,
  TeamMemberTranslation,
} from "./types.multilocale";

function flattenTeamMember(row: TeamMemberRow, locale: string): TeamMember {
  return (
    withLocale(row, locale, (r, t) => ({
      id: r.id,
      status: r.status,
      name: r.name,
      slug: r.slug,
      role: t?.role ?? null,
      bio: t?.bio ?? null,
      photo: r.photo,
      email: r.email ?? null,
      sort: r.sort ?? null,
    })) ?? {
      id: row.id,
      status: row.status,
      name: row.name,
      slug: row.slug,
      role: null,
      bio: null,
      photo: row.photo,
      email: row.email ?? null,
      sort: row.sort ?? null,
    }
  );
}

const TEAM_MEMBER_FIELDS = [
  "id",
  "status",
  "name",
  "slug",
  "photo",
  "email",
  "sort",
  { translations: ["id", "languages_code", "role", "bio"] },
] as const;

export function teamMemberPhotoUrl(member: TeamMember): string | null {
  const id = directusFileId(member.photo);
  return id ? directusAssetUrl(id) : null;
}

export async function getTeamMembers(
  options: GetTeamMembersOptions = {},
): Promise<TeamMember[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.team_members) {
    dkitQueryFailed("collections.team_members missing — re-run `dkit add team`");
    return [];
  }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(
      readItems(collections.team_members, {
        filter: status,
        deep: translationsDeepFilter(locale),
        fields: [...TEAM_MEMBER_FIELDS],
        sort: options.sort ?? ["sort", "name"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
    return (rows as TeamMemberRow[]).map((r) => flattenTeamMember(r, locale));
  } catch (err) {
    dkitQueryFailed(`getTeamMembers failed`, err);
    return [];
  }
}

export async function getTeamMemberBySlug(
  slug: string,
  options: GetTeamMemberBySlugOptions = {},
): Promise<TeamMember | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.team_members) {
    dkitQueryFailed("collections.team_members missing");
    return null;
  }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const filter = status
    ? { _and: [status, { slug: { _eq: slug } }] }
    : { slug: { _eq: slug } };
  try {
    const rows = await client.request(
      readItems(collections.team_members, {
        filter,
        deep: translationsDeepFilter(locale),
        fields: [...TEAM_MEMBER_FIELDS],
        limit: 1,
      }),
    );
    const row = (rows as TeamMemberRow[])[0];
    return row ? flattenTeamMember(row, locale) : null;
  } catch (err) {
    dkitQueryFailed(`getTeamMemberBySlug(${slug}) failed`, err);
    return null;
  }
}

export async function getTeamMemberById(
  id: string,
  options: GetTeamMemberBySlugOptions = {},
): Promise<TeamMember | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.team_members) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const row = await client.request(
      readItem(collections.team_members, id, {
        deep: translationsDeepFilter(locale),
        fields: [...TEAM_MEMBER_FIELDS],
      }),
    );
    return row ? flattenTeamMember(row as TeamMemberRow, locale) : null;
  } catch (err) {
    dkitQueryFailed(`getTeamMemberById(${id}) failed`, err);
    return null;
  }
}
