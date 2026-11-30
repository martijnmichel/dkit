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
  GetTeamMemberBySlugOptions,
  GetTeamMembersOptions,
  TeamMember,
} from "./types";

export type {
  DirectusFileRef,
  GetTeamMemberBySlugOptions,
  GetTeamMembersOptions,
  TeamMember,
} from "./types";

const TEAM_MEMBER_FIELDS = [
  "id",
  "status",
  "name",
  "slug",
  "role",
  "bio",
  "photo",
  "email",
  "sort",
] as const;

export function teamMemberPhotoUrl(member: TeamMember): string | null {
  const id = directusFileId(member.photo);
  return id ? directusAssetUrl(id) : null;
}

function statusFilter(status: string | null | undefined) {
  if (status === null) return undefined;
  return { status: { _eq: status ?? "published" } };
}

function queryLimit(limit: number | undefined): number | undefined {
  return typeof limit === "number" && Number.isFinite(limit) ? limit : undefined;
}

/** Team members, sorted by manual sort then name. Defaults to status=published. */
export async function getTeamMembers(
  options: GetTeamMembersOptions = {},
): Promise<TeamMember[]> {
  const client = getDirectus();
  if (!client) return [];
  if (!collections.team_members) {
    dkitQueryFailed(
      'collections.team_members missing from lib/dkit/config — re-run `dkit add team`',
    );
    return [];
  }
  const status = statusFilter(options.status);
  const limit = queryLimit(options.limit);
  try {
    return await client.request(
      readItems(collections.team_members, {
        filter: status,
        fields: [...TEAM_MEMBER_FIELDS],
        sort: options.sort ?? ["sort", "name"],
        ...(limit !== undefined ? { limit } : {}),
      }),
    );
  } catch (err) {
    dkitQueryFailed(
      `getTeamMembers failed (collection=${collections.team_members})`,
      err,
    );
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
    dkitQueryFailed("collections.team_members missing from lib/dkit/config");
    return null;
  }
  const status = statusFilter(options.status);
  const and: Record<string, unknown>[] = [{ slug: { _eq: slug } }];
  if (status) and.unshift(status);
  try {
    const rows = await client.request(
      readItems(collections.team_members, {
        filter: { _and: and },
        fields: [...TEAM_MEMBER_FIELDS],
        limit: 1,
      }),
    );
    return rows[0] ?? null;
  } catch (err) {
    dkitQueryFailed(
      `getTeamMemberBySlug(${slug}) failed (collection=${collections.team_members})`,
      err,
    );
    return null;
  }
}

export async function getTeamMemberById(
  id: string,
): Promise<TeamMember | null> {
  const client = getDirectus();
  if (!client) return null;
  if (!collections.team_members) return null;
  try {
    return await client.request(
      readItem(collections.team_members, id, {
        fields: [...TEAM_MEMBER_FIELDS],
      }),
    );
  } catch (err) {
    dkitQueryFailed(`getTeamMemberById(${id}) failed`, err);
    return null;
  }
}
