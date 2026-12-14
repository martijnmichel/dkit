import { normalizeStyle, type PreviewStyle } from "@/preview/styles";

/**
 * Module mirror of PreviewStyleProvider — safe to read from RSC / plain TS.
 * Client provider writes here during render; RSC may see the default until then.
 */
let activePreviewStyle: PreviewStyle = "nova";

export function getPreviewStyle(): PreviewStyle {
  return activePreviewStyle;
}

export function setPreviewStyle(style: string): void {
  activePreviewStyle = normalizeStyle(style);
}
