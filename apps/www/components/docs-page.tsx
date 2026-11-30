import {
  OnThisPageMobile,
  OnThisPageRail,
  type TocItem,
} from "@/components/on-this-page";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

export function DocsPage({
  title,
  description,
  toc,
  icon: Icon,
  children,
  className,
}: {
  title: string;
  description?: string;
  toc?: TocItem[];
  icon?: LucideIcon;
  children: React.ReactNode;
  /** Outer width; default matches docs shell (max-w-7xl). Home-aligned pages use max-w-5xl. */
  className?: string;
}) {
  const items = toc ?? [];

  return (
    <div
      className={cn(
        "mx-auto w-full max-w-7xl bg-background px-6 py-10 lg:px-10",
        className,
      )}
    >
      <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_11rem] xl:gap-12">
        <article className="module-prose min-w-0">
          {items.length ? <OnThisPageMobile items={items} /> : null}
          <h1 className="flex items-center gap-3 text-foreground">
            {Icon ? (
              <Icon className="size-7 shrink-0 text-primary" aria-hidden />
            ) : null}
            {title}
          </h1>
          {description ? (
            <p className="lede mt-3 max-w-2xl">{description}</p>
          ) : null}
          <div className="mt-10 space-y-10">{children}</div>
        </article>
        {items.length ? (
          <aside className="hidden xl:block">
            <OnThisPageRail items={items} />
          </aside>
        ) : null}
      </div>
    </div>
  );
}

export function DocsSection({
  id,
  title,
  icon: Icon,
  children,
}: {
  id: string;
  title: string;
  icon?: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="flex items-center gap-2 text-foreground">
        {Icon ? (
          <Icon className="size-5 shrink-0 text-primary" aria-hidden />
        ) : null}
        {title}
      </h2>
      <div className="mt-4 space-y-4 text-[0.9875rem] leading-relaxed text-foreground/90">
        {children}
      </div>
    </section>
  );
}
