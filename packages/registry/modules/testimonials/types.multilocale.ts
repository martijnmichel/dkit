export type DirectusFileRef = { id: string };

export type TestimonialTranslation = {
  id: number;
  testimonials_id?: string;
  languages_code?: string | { code?: string };
  quote: string;
  author_role?: string | null;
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
  status?: string | null;
  limit?: number;
  sort?: string[];
  locale?: string;
};
