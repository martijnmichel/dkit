"use client";

import { useActionState } from "react";
import {
  submitCareersApplication,
  type CareersApplicationFormState,
} from "@/lib/dkit/careers";

const initial: CareersApplicationFormState = { ok: false };

export function CareersApplyForm({ jobId }: { jobId?: string }) {
  const [state, action, pending] = useActionState(
    submitCareersApplication,
    initial,
  );

  if (state.ok) {
    return (
      <p>
        Thanks for applying! Your application has been received. We&apos;ll be
        in touch soon.
      </p>
    );
  }

  return (
    <form action={action}>
      {jobId ? <input type="hidden" name="job" value={jobId} /> : null}

      <fieldset>
        <legend>Your details</legend>
        <p>
          <label htmlFor="name">
            Name <abbr title="required">*</abbr>
          </label>
          <br />
          <input id="name" name="name" required />
        </p>
        <p>
          <label htmlFor="email">
            Email <abbr title="required">*</abbr>
          </label>
          <br />
          <input id="email" name="email" type="email" required />
        </p>
        <p>
          <label htmlFor="phone">Phone</label>
          <br />
          <input id="phone" name="phone" type="tel" />
        </p>
        <p>
          <label htmlFor="linkedin_url">LinkedIn</label>
          <br />
          <input
            id="linkedin_url"
            name="linkedin_url"
            type="url"
            placeholder="https://linkedin.com/in/…"
          />
        </p>
      </fieldset>

      <p>
        <label htmlFor="message">Message</label>
        <br />
        <textarea id="message" name="message" rows={4} />
      </p>

      {state.error ? <p>{state.error}</p> : null}

      <p>
        <button type="submit" disabled={pending}>
          {pending ? "Sending…" : "Submit application"}
        </button>
      </p>
    </form>
  );
}
