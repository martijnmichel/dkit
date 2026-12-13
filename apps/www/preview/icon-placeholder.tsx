"use client";

import { icons, type LucideProps } from "lucide-react";
import type { ComponentType } from "react";

/**
 * Stand-in for shadcn create’s IconPlaceholder — preview packs only need Lucide.
 * Registry files reference `@/app/(create)/components/icon-placeholder`.
 */
export function IconPlaceholder({
  lucide,
  className,
  ...props
}: LucideProps & {
  lucide?: string;
  tabler?: string;
  hugeicons?: string;
  phosphor?: string;
  remixicon?: string;
}) {
  const raw = lucide?.replace(/Icon$/, "") ?? "Circle";
  const Comp = (icons[raw as keyof typeof icons] ??
    icons.Circle) as ComponentType<LucideProps>;
  return <Comp className={className} {...props} />;
}
