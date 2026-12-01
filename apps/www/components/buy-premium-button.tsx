"use client";

import { Button } from "@/components/ui/button";
import { SITE } from "@/lib/seo";
import { useState } from "react";

export function BuyPremiumButton({
  product = "page-builder",
  priceUsd = SITE.pageBuilderPriceUsd,
  label,
}: {
  product?: string;
  priceUsd?: number;
  label?: string;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function checkout() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(`${SITE.registryApi}/registry/v1/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || `Checkout failed (${res.status})`);
      }
      window.location.href = data.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPending(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button type="button" onClick={checkout} disabled={pending}>
        {pending
          ? "Redirecting…"
          : label ?? `Buy once — $${priceUsd}`}
      </Button>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
