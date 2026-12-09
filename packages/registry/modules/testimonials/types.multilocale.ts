type SortField<T extends string> = T | `-${T}`;

export type DirectusFileRef = { id: string };

export type TestimonialTranslation = {
  id: number;
  testimonials_id?: string;
  languages_code?: string | { code?: string };
  quote: string;
  author_role?: string | null;
};

export type TestimonialRow = {
  id: string;
  status: "published" | "draft";
  author_name: string;
  company?: string | null;
  avatar?: string | DirectusFileRef | null;
  sort?: number | null;
  translations?: TestimonialTranslation[] | null;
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

export type GetTestimonialsOptions = {
  status?: Testimonial["status"] | null;
  limit?: number;
  sort?: Array<SortField<"sort" | "id" | "status" | "author_name">>;
  locale?: string;
};
/** Logical collections → SDK schema shapes (no folder keys). */
export type DirectusSchema = {
  testimonials: TestimonialRow[];
  testimonials_translations: TestimonialTranslation[];
};
