"use server";

import { createItem, getDirectus } from "@/lib/dkit/client";
import { z } from "zod";
import { collections, defaultLocale } from "@/lib/dkit/config";
import { getRequestLocale } from "@/lib/dkit/locale";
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
  locale: z.string().max(15).nullable().optional(),
});

async function resolveLocale(explicit?: string | null): Promise<string> {
  if (explicit) return explicit;
  try { const r = await getRequestLocale(); if (r) return r; } catch {}
  return defaultLocale;
}

/** Create a booking request (inbox) with optional locale. */
export async function createBookingSubmission(
  input: BookingRequestInput,
): Promise<{ ok: true; id?: string } | { ok: false; error: string }> {
  const locale = await resolveLocale(input.locale);
  const parsed = schema.safeParse({ ...input, locale });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const client = getDirectus();
  if (!client) return { ok: false, error: "Missing DIRECTUS_URL" };

  try {
    const row = await client.request(
      createItem(collections.booking_requests, parsed.data),
    );
    return { ok: true, id: (row as BookingRequest)?.id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Submission failed" };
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
    preferred_date: formData.get("preferred_date") ? String(formData.get("preferred_date")) : null,
    preferred_time: formData.get("preferred_time") ? String(formData.get("preferred_time")) : null,
    message: formData.get("message") ? String(formData.get("message")) : null,
    locale: formData.get("locale") ? String(formData.get("locale")) : null,
  };
  const result = await createBookingSubmission(raw);
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true };
}
