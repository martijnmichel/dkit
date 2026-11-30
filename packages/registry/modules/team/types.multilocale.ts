export type DirectusFileRef = { id: string };

export type TeamMemberTranslation = {
  id: number;
  team_members_id?: string;
  languages_code?: string | { code?: string };
  role?: string | null;
  bio?: string | null;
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
  status?: string | null;
  limit?: number;
  sort?: string[];
  locale?: string;
};

export type GetTeamMemberBySlugOptions = {
  status?: string | null;
  locale?: string;
};
