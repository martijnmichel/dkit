export type FormSubmission = {
  id: string;
  status: "new" | "read" | "archived";
  name: string;
  email: string;
  message: string;
  created_at?: string | null;
  locale?: string | null;
};

export type FormSubmissionInput = {
  name: string;
  email: string;
  message: string;
  locale?: string | null;
};

export type ContactFormState = {
  ok: boolean;
  error?: string;
};
/** Logical collections → SDK schema shapes (no folder keys). */
export type DirectusSchema = {
  form_submissions: FormSubmission[];
};
