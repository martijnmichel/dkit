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
  status?: string | null;
  limit?: number;
  sort?: string[];
};

export type GetTeamMemberBySlugOptions = {
  status?: string | null;
};
