type SortField<T extends string> = T | `-${T}`;

/* ── Translation row type ── */

export type FaqItemTranslation = {
  id: number;
  faq_items_id?: string;
  languages_code?: string | { code?: string };
  question: string;
  answer: string;
  category?: string | null;
};

/* ── Wire type ── */

export type FaqItemRow = {
  id: string;
  status: "published" | "draft";
  sort?: number | null;
  translations?: FaqItemTranslation[] | null;
};

/* ── Public API type (flat) ── */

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
  sort?: Array<SortField<"sort" | "id" | "status">>;
  locale?: string;
};
/** Logical collections → SDK schema shapes (no folder keys). */
export type DirectusSchema = {
  faq_items: FaqItemRow[];
  faq_items_translations: FaqItemTranslation[];
};
