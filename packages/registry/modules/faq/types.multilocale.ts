/* ── Translation row type ── */

export type FaqItemTranslation = {
  id: number;
  faq_items_id?: string;
  languages_code?: string | { code?: string };
  question: string;
  answer: string;
  category?: string | null;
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
  status?: string | null;
  limit?: number;
  /** Filter by category label. */
  category?: string;
  sort?: string[];
  locale?: string;
};
