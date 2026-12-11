"use client";

import { useState } from "react";
import {
  computeCartTotals,
  formatCartMoney,
  type CartSettings,
} from "@/lib/dkit/cart.types";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function CartDrawerClient({
  cartPath,
  count,
  items,
  settings,
}: {
  cartPath: string;
  count: number;
  items: Array<{
    id: string;
    qty: number;
    title: string;
    variantLabel: string | null;
    unitPrice: number | null;
  }>;
  settings: CartSettings;
}) {
  const [open, setOpen] = useState(false);
  const totals = computeCartTotals(
    items.map((item) => ({ qty: item.qty, unitPrice: item.unitPrice })),
    settings,
  );
  const money = (n: number) => formatCartMoney(n, totals.currency);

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
        <div className="absolute right-0 z-50 mt-2 w-80 rounded-xl border border-border bg-background p-4 shadow-lg">
          {items.length === 0 ? (
            <p className="text-sm text-muted-foreground">Your cart is empty.</p>
          ) : (
            <>
              <ul className="mb-4 space-y-2 text-sm">
                {items.map((item) => (
                  <li key={item.id} className="flex justify-between gap-3">
                    <span>
                      {item.title}
                      {item.variantLabel ? ` · ${item.variantLabel}` : ""}
                    </span>
                    <span className="shrink-0 text-muted-foreground">
                      ×{item.qty}
                    </span>
                  </li>
                ))}
              </ul>
              <dl className="mb-4 space-y-1 border-t border-border pt-3 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Subtotal</dt>
                  <dd className="font-medium">{money(totals.subtotal)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">
                    Shipping{totals.freeShippingApplied ? " (free)" : ""}
                  </dt>
                  <dd className="font-medium">{money(totals.shipping)}</dd>
                </div>
                <div className="flex justify-between gap-3 text-base">
                  <dt className="font-semibold">Total</dt>
                  <dd className="font-semibold">{money(totals.total)}</dd>
                </div>
              </dl>
            </>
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
