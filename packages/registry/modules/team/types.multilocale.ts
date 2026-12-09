type SortField<T extends string> = T | `-${T}`;

export type DirectusFileRef = { id: string };

export type TeamMemberTranslation = {
  id: number;
  team_members_id?: string;
  languages_code?: string | { code?: string };
  role?: string | null;
  bio?: string | null;
};

export type TeamMemberRow = {
  id: string;
  status: "published" | "draft" | "archived";
  name: string;
  slug: string;
  photo?: string | DirectusFileRef | null;
  email?: string | null;
  sort?: number | null;
  translations?: TeamMemberTranslation[] | null;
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

export type GetTeamMembersOptions = {
  status?: TeamMember["status"] | null;
  limit?: number;
  sort?: Array<SortField<"sort" | "name" | "id" | "status" | "slug">>;
  locale?: string;
};

export type GetTeamMemberBySlugOptions = {
  status?: TeamMember["status"] | null;
  locale?: string;
};
/** Logical collections → SDK schema shapes (no folder keys). */
export type DirectusSchema = {
  team_members: TeamMemberRow[];
  team_members_translations: TeamMemberTranslation[];
};
