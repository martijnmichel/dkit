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

export function Card(props: Props) {
  const style = usePreviewStyle();
  const Comp = (PACKS[style] as Record<string, unknown>)["Card"] as
    | ComponentType<Props>
    | undefined;
  if (!Comp) return null;
  return <Comp {...props} />;
}
export function CardHeader(props: Props) {
  const style = usePreviewStyle();
  const Comp = (PACKS[style] as Record<string, unknown>)["CardHeader"] as
    | ComponentType<Props>
    | undefined;
  if (!Comp) return null;
  return <Comp {...props} />;
}
export function CardFooter(props: Props) {
  const style = usePreviewStyle();
  const Comp = (PACKS[style] as Record<string, unknown>)["CardFooter"] as
    | ComponentType<Props>
    | undefined;
  if (!Comp) return null;
  return <Comp {...props} />;
}
export function CardTitle(props: Props) {
  const style = usePreviewStyle();
  const Comp = (PACKS[style] as Record<string, unknown>)["CardTitle"] as
    | ComponentType<Props>
    | undefined;
  if (!Comp) return null;
  return <Comp {...props} />;
}
export function CardAction(props: Props) {
  const style = usePreviewStyle();
  const Comp = (PACKS[style] as Record<string, unknown>)["CardAction"] as
    | ComponentType<Props>
    | undefined;
  if (!Comp) return null;
  return <Comp {...props} />;
}
export function CardDescription(props: Props) {
  const style = usePreviewStyle();
  const Comp = (PACKS[style] as Record<string, unknown>)["CardDescription"] as
    | ComponentType<Props>
    | undefined;
  if (!Comp) return null;
  return <Comp {...props} />;
}
export function CardContent(props: Props) {
  const style = usePreviewStyle();
  const Comp = (PACKS[style] as Record<string, unknown>)["CardContent"] as
    | ComponentType<Props>
    | undefined;
  if (!Comp) return null;
  return <Comp {...props} />;
}

