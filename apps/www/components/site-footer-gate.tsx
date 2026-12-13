"use client";

import { SiteFooter } from "@/components/site-header";
import { usePathname } from "next/navigation";

/** Hide marketing footer on full-viewport create studio. */
export function SiteFooterGate() {
  const pathname = usePathname();
  if (pathname?.startsWith("/create")) return null;
  return <SiteFooter />;
}
