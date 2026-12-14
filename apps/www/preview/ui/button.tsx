"use client";

import type { ComponentType, ReactNode } from "react";
import { usePreviewStyle } from "@/preview/style-context";
import * as sera from "@/preview/generated/ui/sera";
import * as luma from "@/preview/generated/ui/luma";
import * as vega from "@/preview/generated/ui/vega";
import * as maia from "@/preview/generated/ui/maia";
import * as rhea from "@/preview/generated/ui/rhea";
import * as nova from "@/preview/generated/ui/nova";
import * as lyra from "@/preview/generated/ui/lyra";
import * as mira from "@/preview/generated/ui/mira";

/** Re-export for client callers; RSC must import from `@/preview/button-variants`. */
export { buttonVariants } from "@/preview/button-variants";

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

export function Button(props: Props) {
  const style = usePreviewStyle();
  const Comp = (PACKS[style] as Record<string, unknown>)["Button"] as
    | ComponentType<Props>
    | undefined;
  if (!Comp) return null;
  return <Comp {...props} />;
}
