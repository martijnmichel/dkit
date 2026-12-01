type DkitSortField<T extends string> = T | `-${T}`;

export type DirectusFileRef = {
  id: string;
};

export type Testimonial = {
  id: string;
  status: "published" | "draft";
  quote: string;
  author_name: string;
  author_role?: string | null;
  company?: string | null;
  avatar?: string | DirectusFileRef | null;
  sort?: number | null;
};

/** Shared list/query options for testimonial fetches. */
export type GetTestimonialsOptions = {
  /** Directus status filter. Default `"published"`. Pass `null` to skip. */
  status?: Testimonial["status"] | null;
  limit?: number;
  sort?: Array<DkitSortField<"sort" | "id" | "status" | "author_name">>;
};
