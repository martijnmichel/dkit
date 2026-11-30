import {
  directusAssetUrl,
  directusFileId,
  dkitQueryFailed,
  getDirectus,
  readItem,
  readItems,
} from "@/lib/dkit/client";
import { collections, defaultLocale } from "@/lib/dkit/config";
import { getRequestLocale } from "@/lib/dkit/locale";
import type { GetTeamMemberBySlugOptions, GetTeamMembersOptions, TeamMember, TeamMemberTranslation } from "./types";

export type { DirectusFileRef, GetTeamMemberBySlugOptions, GetTeamMembersOptions, TeamMember, TeamMemberTranslation } from "./types";

function pickTranslation<T extends { languages_code?: string | { code?: string } }>(rows: T[] | null | undefined, locale: string): T | undefined {
  if (!Array.isArray(rows) || rows.length === 0) return undefined;
  return rows.find((r) => { const c = typeof r.languages_code === "string" ? r.languages_code : r.languages_code?.code; return c === locale; }) ?? rows[0];
}

async function resolveLocale(explicit?: string | null): Promise<string> {
  if (explicit) return explicit;
  try { const r = await getRequestLocale(); if (r) return r; } catch {}
  return defaultLocale;
}

function flattenTeamMember(row: Record<string, unknown>, locale: string): TeamMember {
  const trans = pickTranslation(row.translations as TeamMemberTranslation[] | undefined, locale);
  return {
    id: row.id as string,
    status: row.status as TeamMember["status"],
    name: row.name as string,
    slug: row.slug as string,
    role: trans?.role ?? null,
    bio: trans?.bio ?? null,
    photo: row.photo as TeamMember["photo"],
    email: (row.email as string | null) ?? null,
    sort: (row.sort as number | null) ?? null,
  };
}

const TEAM_MEMBER_FIELDS = [
  "id", "status", "name", "slug", "photo", "email", "sort",
  { translations: ["id", "languages_code", "role", "bio"] },
] as const;

export function teamMemberPhotoUrl(member: TeamMember): string | null {
  const id = directusFileId(member.photo);
  return id ? directusAssetUrl(id) : null;
}

function statusFilter(s: string | null | undefined) { if (s === null) return undefined; return { status: { _eq: s ?? "published" } }; }
function queryLimit(l: number | undefined) { return typeof l === "number" && Number.isFinite(l) ? l : undefined; }

export async function getTeamMembers(options: GetTeamMembersOptions = {}): Promise<TeamMember[]> {
  const client = getDirectus(); if (!client) return [];
  if (!collections.team_members) { dkitQueryFailed('collections.team_members missing — re-run `dkit add team`'); return []; }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status); const limit = queryLimit(options.limit);
  try {
    const rows = await client.request(readItems(collections.team_members, {
      filter: status,
      deep: { translations: { _filter: { languages_code: { _eq: locale } } } } as Record<string, unknown>,
      fields: [...TEAM_MEMBER_FIELDS], sort: options.sort ?? ["sort", "name"],
      ...(limit !== undefined ? { limit } : {}),
    }));
    return (rows as Record<string, unknown>[]).map((r) => flattenTeamMember(r, locale));
  } catch (err) { dkitQueryFailed(`getTeamMembers failed`, err); return []; }
}

export async function getTeamMemberBySlug(slug: string, options: GetTeamMemberBySlugOptions = {}): Promise<TeamMember | null> {
  const client = getDirectus(); if (!client) return null;
  if (!collections.team_members) { dkitQueryFailed("collections.team_members missing"); return null; }
  const locale = await resolveLocale(options.locale);
  const status = statusFilter(options.status);
  const and: Record<string, unknown>[] = [{ slug: { _eq: slug } }];
  if (status) and.unshift(status);
  try {
    const rows = await client.request(readItems(collections.team_members, { filter: { _and: and }, fields: [...TEAM_MEMBER_FIELDS], limit: 1 }));
    const row = (rows as Record<string, unknown>[])[0]; return row ? flattenTeamMember(row, locale) : null;
  } catch (err) { dkitQueryFailed(`getTeamMemberBySlug(${slug}) failed`, err); return null; }
}

export async function getTeamMemberById(id: string, options: GetTeamMemberBySlugOptions = {}): Promise<TeamMember | null> {
  const client = getDirectus(); if (!client) return null; if (!collections.team_members) return null;
  const locale = await resolveLocale(options.locale);
  try {
    const row = await client.request(readItem(collections.team_members, id, { fields: [...TEAM_MEMBER_FIELDS] }));
    return row ? flattenTeamMember(row as Record<string, unknown>, locale) : null;
  } catch (err) { dkitQueryFailed(`getTeamMemberById(${id}) failed`, err); return null; }
}
