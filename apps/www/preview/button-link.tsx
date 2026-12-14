"use client";

import Link from "next/link";
import { buttonVariants } from "@/preview/button-variants";
import { usePreviewStyle } from "@/preview/style-context";
import { cn } from "@/lib/utils";

/**
 * Style-aware CTA for morph preview (active style pack buttonVariants).
 * Recipe sources use `<Button asChild><Link/>` — preview sync rewrites here.
 */
export function PreviewButtonLink({
  href,
  variant = "default",
  size = "lg",
  className,
  children,
}: {
  href: string;
  variant?: "default" | "outline" | "secondary" | "ghost" | "destructive" | "link";
  size?: "default" | "xs" | "sm" | "lg" | "icon" | "icon-xs" | "icon-sm" | "icon-lg";
  className?: string;
  children: React.ReactNode;
}) {
  // Subscribe so CTAs remorph when the style pack changes.
  usePreviewStyle();
  return (
    <Link
      href={href}
      className={cn(buttonVariants({ variant, size }), className)}
    >
      {children}
    </Link>
  );
}
