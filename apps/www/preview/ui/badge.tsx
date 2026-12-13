"use client";

import type { ComponentType, ReactNode } from "react";
import { getPreviewStyle, usePreviewStyle } from "@/preview/style-context";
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

type Props = Record<string, unknown> & { children?: ReactNode };

export function Badge(props: Props) {
  const style = usePreviewStyle();
  const Comp = (PACKS[style] as Record<string, unknown>)["Badge"] as
    | ComponentType<Props>
    | undefined;
  if (!Comp) return null;
  return <Comp {...props} />;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function badgeVariants(...args: any[]) {
  const style = getPreviewStyle();
  const fn = (PACKS[style] as any)["badgeVariants"] ?? (sera as any)["badgeVariants"];
  return typeof fn === "function" ? fn(...args) : "";
}
