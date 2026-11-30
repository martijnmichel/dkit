"use server";

import { createItem, getDirectus } from "@/lib/dkit/client";
import { z } from "zod";
import { collections } from "@/lib/dkit/config";
import type {
  BookingFormState,
  BookingRequest,
  BookingRequestInput,
} from "./types";

export type {
  BookingFormState,
  BookingRequest,
  BookingRequestInput,
} from "./types";

const schema = z.object({
  name: z.string().min(1, "Name is required").max(120),
  email: z.string().email("Enter a valid email address").max(200),
  phone: z.string().max(40).nullable().optional(),
  service: z.string().max(120).nullable().optional(),
  preferred_date: z.string().nullable().optional(),
  preferred_time: z.string().max(40).nullable().optional(),
  message: z.string().max(5000).nullable().optional(),
});

/** Create a booking request (inbox). Prefer submitBookingForm from UI. */
export async function createBookingSubmission(
  input: BookingRequestInput,
): Promise<{ ok: true; id?: string } | { ok: false; error: string }> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const client = getDirectus();
  if (!client) return { ok: false, error: "Missing DIRECTUS_URL" };

  try {
    const row = await client.request(
      createItem(collections.booking_requests, parsed.data),
    );
    return { ok: true, id: (row as BookingRequest)?.id };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Submission failed",
    };
  }
}

/** Server Action for the booking form UI. */
export async function submitBookingForm(
  _prev: BookingFormState,
  formData: FormData,
): Promise<BookingFormState> {
  const raw = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: formData.get("phone") ? String(formData.get("phone")) : null,
    service: formData.get("service") ? String(formData.get("service")) : null,
    preferred_date: formData.get("preferred_date")
      ? String(formData.get("preferred_date"))
      : null,
    preferred_time: formData.get("preferred_time")
      ? String(formData.get("preferred_time"))
      : null,
    message: formData.get("message") ? String(formData.get("message")) : null,
  };
  const result = await createBookingSubmission(raw);
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true };
}
