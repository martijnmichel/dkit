type DkitSortField<T extends string> = T | `-${T}`;

export type FaqItem = {
  id: string;
  status: "published" | "draft";
  sort?: number | null;
  question: string;
  answer: string;
  category?: string | null;
};

export type GetFaqItemsOptions = {
  /** Directus status filter. Default `"published"`. Pass `null` to skip. */
  status?: FaqItem["status"] | null;
  limit?: number;
  /** Filter by category label. */
  category?: string;
  sort?: Array<DkitSortField<"sort" | "id" | "status">>;
};
