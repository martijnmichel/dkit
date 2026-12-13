"use client";

import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  type ReactNode,
} from "react";
import { normalizeStyle, type PreviewStyle } from "@/preview/styles";

const StyleCtx = createContext<PreviewStyle>("nova");

/** Module mirror for non-React callers (buttonVariants in RSC/className). */
let activePreviewStyle: PreviewStyle = "nova";

export function getPreviewStyle(): PreviewStyle {
  return activePreviewStyle;
}

export function PreviewStyleProvider({
  style,
  children,
}: {
  style: string;
  children: ReactNode;
}) {
  const value = useMemo(() => normalizeStyle(style), [style]);
  useLayoutEffect(() => {
    activePreviewStyle = value;
    return () => {
      activePreviewStyle = "nova";
    };
  }, [value]);
  activePreviewStyle = value;
  return <StyleCtx.Provider value={value}>{children}</StyleCtx.Provider>;
}

export function usePreviewStyle(): PreviewStyle {
  return useContext(StyleCtx);
}
