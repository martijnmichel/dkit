"use server";

import { createItem, getDirectus } from "@/lib/dkit/client";
import { z } from "zod";
import { collections } from "@/lib/dkit/config";
import { resolveLocale } from "@/lib/dkit/i18n";
import type {
  ContactFormState,
  FormSubmission,
  FormSubmissionInput,
} from "./types.multilocale";

export type {
  ContactFormState,
  FormSubmission,
  FormSubmissionInput,
} from "./types.multilocale";

const schema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email().max(200),
  message: z.string().min(1).max(5000),
  locale: z.string().max(15).nullable().optional(),
});

/** Create a contact-form submission (inbox) with optional locale. */
export async function createContactSubmission(
  input: FormSubmissionInput,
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
      createItem(collections.form_submissions, parsed.data),
    );
    return { ok: true, id: (row as FormSubmission)?.id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Submission failed" };
  }
}

/** Server Action for the contact form UI. */
export async function submitContactForm(
  _prev: ContactFormState,
  formData: FormData,
): Promise<ContactFormState> {
  const result = await createContactSubmission({
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    message: String(formData.get("message") ?? ""),
    locale: formData.get("locale") ? String(formData.get("locale")) : null,
  });
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true };
}

/** @deprecated prefer createContactSubmission */
export const createSubmission = createContactSubmission;
