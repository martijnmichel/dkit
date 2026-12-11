"use client";

import { useState, useTransition } from "react";
import { addCartItem } from "@/lib/dkit/cart";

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
    <div className="dkit-stack">
      {variants && variants.length > 0 ? (
        <label>
          Option
          <select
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
      <button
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
      </button>
      {message ? <p>{message}</p> : null}
    </div>
  );
}
