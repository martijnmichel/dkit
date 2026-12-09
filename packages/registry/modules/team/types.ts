type SortField<T extends string> = T | `-${T}`;

export type DirectusFileRef = {
  id: string;
};

export type TeamMember = {
  id: string;
  status: "published" | "draft" | "archived";
  name: string;
  slug: string;
  role?: string | null;
  bio?: string | null;
  photo?: string | DirectusFileRef | null;
  email?: string | null;
  sort?: number | null;
};

/** Shared list/query options for team member fetches. */
export type GetTeamMembersOptions = {
  /** Directus status filter. Default `"published"`. Pass `null` to skip. */
  status?: TeamMember["status"] | null;
  limit?: number;
  sort?: Array<SortField<"sort" | "name" | "id" | "status" | "slug">>;
};

export type GetTeamMemberBySlugOptions = {
  status?: TeamMember["status"] | null;
};
/** Logical collections → SDK schema shapes (no folder keys). */
export type DirectusSchema = {
  team_members: TeamMember[];
};
