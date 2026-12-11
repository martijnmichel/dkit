"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { removeCartItem, updateCartItemQty } from "@/lib/dkit/cart";
import {
  computeCartTotals,
  formatCartMoney,
  type CartSettings,
} from "@/lib/dkit/cart.types";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Line = {
  id: string;
  qty: number;
  title: string;
  variantLabel: string | null;
  unitPrice: number | null;
  imageUrl: string | null;
};

function itemsSignature(items: Line[]): string {
  return items.map((item) => `${item.id}:${item.qty}`).join("|");
}

function TrashIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      className={className}
      aria-hidden
    >
      <path d="M4 7h16" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
      <path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-12" />
      <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}

export function CartSidebarRailClient({
  cartPath,
  items: serverItems,
  settings,
}: {
  cartPath: string;
  items: Line[];
  settings: CartSettings;
}) {
  const router = useRouter();
  const [items, setItems] = useState(serverItems);
  const [serverSig, setServerSig] = useState(() => itemsSignature(serverItems));
  const [pending, startTransition] = useTransition();
  const refresh = () => router.refresh();

  // Keep rail in sync when layout refresh sends new cart props (add-to-cart).
  const nextSig = itemsSignature(serverItems);
  if (nextSig !== serverSig) {
    setServerSig(nextSig);
    setItems(serverItems);
  }

  if (items.length === 0) return null;

  const totals = computeCartTotals(
    items.map((item) => ({ qty: item.qty, unitPrice: item.unitPrice })),
    settings,
  );
  const money = (n: number) => formatCartMoney(n, totals.currency);

  const setQty = (id: string, qty: number) => {
    startTransition(async () => {
      const result =
        qty < 1
          ? await removeCartItem(id)
          : await updateCartItemQty(id, qty);
      if (!result.ok) return;
      setItems((prev) =>
        qty < 1
          ? prev.filter((row) => row.id !== id)
          : prev.map((row) => (row.id === id ? { ...row, qty } : row)),
      );
      refresh();
    });
  };

  return (
    <>
      <div
        className="hidden w-[11.5rem] shrink-0 lg:block xl:w-[13rem]"
        aria-hidden
      />
      <aside
        className="fixed inset-y-0 right-0 z-30 hidden w-[11.5rem] flex-col border-l border-border bg-background xl:w-[13rem] lg:flex"
        aria-label="Cart summary"
      >
        <div className="border-b border-border px-3 py-4 text-center">
          <p className="text-xs text-foreground">Subtotal</p>
          <p className="mt-0.5 text-lg font-bold tracking-tight text-red-700 dark:text-red-400">
            {money(totals.subtotal)}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {totals.freeShippingApplied
              ? "Free shipping"
              : `+ ${money(totals.shipping)} shipping`}
          </p>
          <p className="mt-0.5 text-xs font-semibold text-foreground">
            Total {money(totals.total)}
          </p>
          <a
            href={cartPath}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "mt-3 w-full rounded-full text-xs",
            )}
          >
            Go to basket
          </a>
        </div>

        <ul className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
          {items.map((item) => (
            <li key={item.id} className="flex flex-col items-center gap-2">
              <div className="relative flex h-28 w-full items-center justify-center overflow-hidden rounded-md bg-muted/40">
                {item.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <span className="px-2 text-center text-[11px] text-muted-foreground">
                    {item.title}
                  </span>
                )}
              </div>
              <p className="text-sm font-semibold text-foreground">
                {item.unitPrice != null ? money(item.unitPrice) : "—"}
              </p>
              <div className="flex h-8 w-full items-center overflow-hidden rounded-full border border-amber-400 bg-background">
                <button
                  type="button"
                  className="flex h-full w-8 items-center justify-center text-foreground hover:bg-muted disabled:opacity-50"
                  disabled={pending}
                  aria-label={`Remove ${item.title}`}
                  onClick={() => setQty(item.id, 0)}
                >
                  <TrashIcon className="h-3.5 w-3.5" />
                </button>
                <span className="flex-1 text-center text-sm font-medium tabular-nums">
                  {item.qty}
                </span>
                <button
                  type="button"
                  className="flex h-full w-8 items-center justify-center text-foreground hover:bg-muted disabled:opacity-50"
                  disabled={pending}
                  aria-label={`Increase ${item.title}`}
                  onClick={() => setQty(item.id, item.qty + 1)}
                >
                  <span className="text-base leading-none">+</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      </aside>
    </>
  );
}
