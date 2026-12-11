"use client";

import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function CartDrawerClient({
  cartPath,
  count,
  items,
}: {
  cartPath: string;
  count: number;
  items: Array<{
    id: string;
    qty: number;
    title: string;
    variantLabel: string | null;
  }>;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        Cart{count > 0 ? ` (${count})` : ""}
      </button>
      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-72 rounded-xl border border-border bg-background p-4 shadow-lg">
          {items.length === 0 ? (
            <p className="text-sm text-muted-foreground">Your cart is empty.</p>
          ) : (
            <ul className="mb-4 space-y-2 text-sm">
              {items.map((item) => (
                <li key={item.id} className="flex justify-between gap-3">
                  <span>
                    {item.title}
                    {item.variantLabel ? ` · ${item.variantLabel}` : ""}
                  </span>
                  <span className="text-muted-foreground">×{item.qty}</span>
                </li>
              ))}
            </ul>
          )}
          <a
            href={cartPath}
            className={cn(buttonVariants({ size: "sm" }), "w-full")}
          >
            View cart
          </a>
        </div>
      ) : null}
    </div>
  );
}
