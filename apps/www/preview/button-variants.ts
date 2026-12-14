/**
 * Server-safe buttonVariants for recipe RSC (detail back-links, etc.).
 * Must not live in a `"use client"` module — Next blocks calling those from RSC.
 */
import { getPreviewStyle } from "@/preview/active-style";
import * as sera from "@/preview/generated/ui/sera";
import * as luma from "@/preview/generated/ui/luma";
import * as vega from "@/preview/generated/ui/vega";
import * as maia from "@/preview/generated/ui/maia";
import * as rhea from "@/preview/generated/ui/rhea";
import * as nova from "@/preview/generated/ui/nova";
import * as lyra from "@/preview/generated/ui/lyra";
import * as mira from "@/preview/generated/ui/mira";

const PACKS = {
  sera,
  luma,
  vega,
  maia,
  rhea,
  nova,
  lyra,
  mira,
} as const;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function buttonVariants(...args: any[]): string {
  const style = getPreviewStyle();
  const fn =
    (PACKS[style] as Record<string, unknown>)["buttonVariants"] ??
    (sera as Record<string, unknown>)["buttonVariants"];
  return typeof fn === "function" ? (fn as (...a: unknown[]) => string)(...args) : "";
}
