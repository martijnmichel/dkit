"use client";

import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type CategoryRailItem = {
  id: string;
  title: string;
  href: string;
  imageUrl?: string | null;
};

export function ProductCategoriesRailClient({
  items,
}: {
  items: CategoryRailItem[];
}) {
  if (!items.length) return null;

  return (
    <section className="w-full border-b border-border py-3">
      <div className="container mx-auto px-6">
        <ScrollArea className="w-full whitespace-nowrap">
          <div className="flex w-max gap-2 pb-3">
            {items.map((item) => (
              <a
                key={item.id}
                href={item.href}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "gap-2 rounded-full no-underline",
                )}
              >
                {item.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.imageUrl}
                    alt=""
                    className="size-5 rounded-full object-cover"
                  />
                ) : null}
                {item.title}
              </a>
            ))}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
    </section>
  );
}
