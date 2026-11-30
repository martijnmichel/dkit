"use client";

import { useActionState } from "react";
import {
  submitBookingForm,
  type BookingFormState,
} from "@/lib/dkit/booking-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const initial: BookingFormState = { ok: false };

/** Uses your project's shadcn/ui components. */
export function BookingForm() {
  const [state, action, pending] = useActionState(submitBookingForm, initial);

  if (state.ok) {
    return (
      <Card className="max-w-lg bg-muted/40">
        <CardContent className="pt-6 text-foreground">
          Thanks — your booking request has been received. We&apos;ll be in
          touch soon.
        </CardContent>
      </Card>
    );
  }

  return (
    <form action={action} className="max-w-lg space-y-4">
      <p className="text-sm text-muted-foreground">
        Fill out the form below to request a booking.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="name">
            Name <span className="text-destructive">*</span>
          </Label>
          <Input id="name" name="name" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">
            Email <span className="text-destructive">*</span>
          </Label>
          <Input id="email" name="email" type="email" required />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" name="phone" type="tel" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="service">Service</Label>
          <Input id="service" name="service" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="preferred_date">Preferred date</Label>
          <Input id="preferred_date" name="preferred_date" type="date" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="preferred_time">Preferred time</Label>
          <Input
            id="preferred_time"
            name="preferred_time"
            placeholder="e.g. 10:00 AM"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="message">Message</Label>
        <Textarea id="message" name="message" rows={4} />
      </div>

      {state.error ? (
        <p className="text-sm text-destructive">{state.error}</p>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Request booking"}
      </Button>
    </form>
  );
}
