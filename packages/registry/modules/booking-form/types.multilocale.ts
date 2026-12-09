export type BookingRequest = {
  id: string;
  status: "new" | "read" | "archived";
  name: string;
  email: string;
  phone?: string | null;
  service?: string | null;
  preferred_date?: string | null;
  preferred_time?: string | null;
  message?: string | null;
  created_at?: string | null;
  locale?: string | null;
};

export type BookingRequestInput = {
  name: string;
  email: string;
  phone?: string | null;
  service?: string | null;
  preferred_date?: string | null;
  preferred_time?: string | null;
  message?: string | null;
  locale?: string | null;
};

export type BookingFormState = {
  ok: boolean;
  error?: string;
};
/** Logical collections → SDK schema shapes (no folder keys). */
export type DirectusSchema = {
  booking_requests: BookingRequest[];
};
