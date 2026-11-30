import type { ReactNode } from "react";

/** Root layout required by Next.js — locale chrome lives under `[locale]`. */
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
