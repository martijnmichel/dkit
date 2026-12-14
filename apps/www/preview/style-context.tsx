"use client";

import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  type ReactNode,
} from "react";
import {
  getPreviewStyle as readPreviewStyle,
  setPreviewStyle,
} from "@/preview/active-style";
import { normalizeStyle, type PreviewStyle } from "@/preview/styles";

const StyleCtx = createContext<PreviewStyle>("nova");

/** @deprecated Prefer `@/preview/active-style` — kept for existing imports. */
export function getPreviewStyle(): PreviewStyle {
  return readPreviewStyle();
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
    setPreviewStyle(value);
    return () => {
      setPreviewStyle("nova");
    };
  }, [value]);
  setPreviewStyle(value);
  return <StyleCtx.Provider value={value}>{children}</StyleCtx.Provider>;
}

export function usePreviewStyle(): PreviewStyle {
  return useContext(StyleCtx);
}
