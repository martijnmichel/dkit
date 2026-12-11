"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addCartItem } from "@/lib/dkit/cart";
import { Button } from "@/components/ui/button";

export function CartAddButton({
  productId,
  variantId = null,
}: {
  productId: string;
  /** Selected variant from product-detail pills (`?variant=`). */
  variantId?: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="flex flex-wrap items-center gap-3">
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
            if (result.ok) router.refresh();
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
