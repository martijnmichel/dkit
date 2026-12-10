"use client";

import { useActionState } from "react";
import {
  submitCareersApplication,
  type CareersApplicationFormState,
} from "@/lib/dkit/careers";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const initial: CareersApplicationFormState = { ok: false };

export function CareersApplyForm({ jobId }: { jobId?: string }) {
  const [state, action, pending] = useActionState(
    submitCareersApplication,
    initial,
  );

  if (state.ok) {
    return (
      <Card className="max-w-lg bg-muted/40">
        <CardContent className="pt-6 text-foreground">
          Thanks for applying! Your application has been received.
          We&apos;ll be in touch soon.
        </CardContent>
      </Card>
    );
  }

  return (
    <form action={action} className="max-w-lg space-y-4">
      <p className="text-sm text-muted-foreground">
        Fill out the form below to apply.
      </p>

      {jobId ? <input type="hidden" name="job" value={jobId} /> : null}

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
          <Label htmlFor="linkedin_url">LinkedIn</Label>
          <Input
            id="linkedin_url"
            name="linkedin_url"
            type="url"
            placeholder="https://linkedin.com/in/…"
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
        {pending ? "Sending…" : "Submit application"}
      </Button>
    </form>
  );
}
