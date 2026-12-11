"use client";

import { useState, useTransition } from "react";
import { addCartItem } from "@/lib/dkit/cart";
import { Button } from "@/components/ui/button";

export function CartAddButton({
  productId,
  variants,
}: {
  productId: string;
  variants?: Array<{ id: string; label: string }> | null;
}) {
  const [variantId, setVariantId] = useState(variants?.[0]?.id ?? "");
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      {variants && variants.length > 0 ? (
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted-foreground">Option</span>
          <select
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            value={variantId}
            onChange={(e) => setVariantId(e.target.value)}
            disabled={pending}
          >
            {variants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <Button
        type="button"
        disabled={pending}
        onClick={() => {
          setMessage(null);
          startTransition(async () => {
            const result = await addCartItem({
              productId,
              variantId: variantId || null,
              qty: 1,
            });
            setMessage(result.ok ? "Added to cart" : result.error);
          });
        }}
      >
        {pending ? "Adding…" : "Add to cart"}
      </Button>
      {message ? (
        <p className="text-sm text-muted-foreground">{message}</p>
      ) : null}
    </div>
  );
}
