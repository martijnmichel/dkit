"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { removeCartItem, updateCartItemQty } from "@/lib/dkit/cart";
import { checkoutAction } from "@/lib/dkit/cart-checkout";
import {
  cartLinesSignature,
  computeCartTotals,
  formatCartMoney,
  type CartLineView,
  type CartSettings,
} from "@/lib/dkit/cart.types";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function CartPageClient({
  items: serverItems,
  productsPath,
  settings,
}: {
  items: CartLineView[];
  productsPath: string;
  settings: CartSettings;
}) {
  const router = useRouter();
  const [items, setItems] = useState(serverItems);
  const [serverSig, setServerSig] = useState(() =>
    cartLinesSignature(serverItems),
  );
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<string | null>(null);
  const refresh = () => router.refresh();

  const nextSig = cartLinesSignature(serverItems);
  if (nextSig !== serverSig) {
    setServerSig(nextSig);
    setItems(serverItems);
  }

  const totals = computeCartTotals(
    items.map((item) => ({ qty: item.qty, unitPrice: item.unitPrice })),
    settings,
  );

  const money = (n: number) => formatCartMoney(n, totals.currency);

  const commitQty = (itemId: string, raw: string, input: HTMLInputElement) => {
    const current = items.find((row) => row.id === itemId)?.qty ?? 1;
    const qty = Math.floor(Number(raw));
    if (!Number.isFinite(qty) || qty < 1) {
      input.value = String(current);
      return;
    }
    if (qty === current) return;
    startTransition(async () => {
      const result = await updateCartItemQty(itemId, qty);
      if (result.ok) {
        setItems((prev) =>
          prev
            .map((row) => (row.id === itemId ? { ...row, qty } : row))
            .filter((row) => row.qty > 0),
        );
        refresh();
      } else {
        input.value = String(current);
      }
    });
  };

  const checkout = () => {
    setStatus(null);
    startTransition(async () => {
      const result = await checkoutAction();
      if (result.status === "redirect" && result.url) {
        window.location.href = result.url;
        return;
      }
      if (result.status === "empty") {
        setStatus("Your cart is empty.");
        return;
      }
      if (result.status === "error") {
        setStatus(result.message);
        return;
      }
      if (result.status === "ok") {
        setItems([]);
        refresh();
      }
    });
  };

  const orderSummary = (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold tracking-tight text-foreground">
        Order summary
      </h2>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Subtotal</dt>
          <dd className="font-medium text-foreground">
            {money(totals.subtotal)}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">
            Shipping
            {totals.freeShippingApplied ? " (free)" : ""}
          </dt>
          <dd className="font-medium text-foreground">
            {money(totals.shipping)}
          </dd>
        </div>
        {totals.tax > 0 ? (
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">
              {settings.prices_include_tax ? "Tax (included)" : "Tax"}
            </dt>
            <dd className="font-medium text-foreground">
              {money(totals.tax)}
            </dd>
          </div>
        ) : null}
        <div className="flex justify-between gap-4 border-t border-border pt-3 text-base">
          <dt className="font-semibold text-foreground">Total</dt>
          <dd className="font-semibold text-foreground">
            {money(totals.total)}
          </dd>
        </div>
      </dl>
      {totals.belowMinOrder && settings.min_order_total != null ? (
        <p className="text-sm text-muted-foreground">
          Minimum order is {money(Number(settings.min_order_total))}.
        </p>
      ) : null}
      <Button
        type="button"
        size="lg"
        className="w-full"
        disabled={pending || totals.belowMinOrder}
        onClick={checkout}
      >
        Checkout
      </Button>
      <a
        href={productsPath}
        className={cn(
          buttonVariants({ variant: "outline", size: "lg" }),
          "w-full",
        )}
      >
        Keep shopping
      </a>
      {status ? (
        <p className="text-sm text-muted-foreground">{status}</p>
      ) : null}
    </div>
  );

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center">
        <p className="text-muted-foreground">Your cart is empty.</p>
        <a
          href={productsPath}
          className={cn(buttonVariants({ variant: "link" }), "mt-4")}
        >
          Keep shopping
        </a>
      </div>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0">
        <ul className="divide-y divide-border">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-medium text-foreground">{item.title}</p>
                {item.variantLabel ? (
                  <p className="text-sm text-muted-foreground">
                    {item.variantLabel}
                  </p>
                ) : null}
                <p className="mt-1 text-sm text-muted-foreground">
                  {item.priceLabel ??
                    (item.unitPrice != null ? money(item.unitPrice) : null)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  className="h-9 w-16 rounded-md border border-input bg-background px-2 text-sm"
                  defaultValue={item.qty}
                  disabled={pending}
                  onBlur={(e) => commitQty(item.id, e.target.value, e.target)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      (e.target as HTMLInputElement).blur();
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  onClick={() => {
                    startTransition(async () => {
                      const result = await removeCartItem(item.id);
                      if (result.ok) {
                        setItems((prev) =>
                          prev.filter((row) => row.id !== item.id),
                        );
                        refresh();
                      }
                    });
                  }}
                >
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <aside className="lg:sticky lg:top-24">
        <div className="rounded-xl border border-border bg-background p-5 shadow-sm">
          {orderSummary}
        </div>
      </aside>
    </div>
  );
}
