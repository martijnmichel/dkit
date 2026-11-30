"use client";

import { useActionState } from "react";
import {
  submitBookingForm,
  type BookingFormState,
} from "@/lib/dkit/booking-form";

const initial: BookingFormState = { ok: false };

/** Minimal kit — semantic form markup only. */
export function BookingForm() {
  const [state, action, pending] = useActionState(submitBookingForm, initial);

  if (state.ok) {
    return (
      <p>
        Thanks — your booking request has been received. We&apos;ll be in touch
        soon.
      </p>
    );
  }

  return (
    <form action={action}>
      <p>Fill out the form below to request a booking.</p>

      <fieldset>
        <legend>Contact details</legend>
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
      </fieldset>

      <fieldset>
        <legend>Booking details</legend>
        <p>
          <label htmlFor="service">Service</label>
          <br />
          <input id="service" name="service" />
        </p>
        <p>
          <label htmlFor="preferred_date">Preferred date</label>
          <br />
          <input id="preferred_date" name="preferred_date" type="date" />
        </p>
        <p>
          <label htmlFor="preferred_time">Preferred time</label>
          <br />
          <input
            id="preferred_time"
            name="preferred_time"
            placeholder="e.g. 10:00 AM"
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
          {pending ? "Sending…" : "Request booking"}
        </button>
      </p>
    </form>
  );
}
