/** Font ids from shadcn create presets → CSS family + stylesheet href. */

export type PreviewFontFace = {
  /** Value for --font-sans / --font-heading (includes fallbacks). */
  family: string;
  /** Stylesheet to inject, or null when system/inherit. */
  href: string | null;
};

const FALLBACK_SANS = "ui-sans-serif, system-ui, sans-serif";
const FALLBACK_MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

function google(familyQuery: string): string {
  return `https://fonts.googleapis.com/css2?family=${familyQuery}&display=swap`;
}

/** Keys match FONT_OPTIONS / FONT_HEADING_OPTIONS in themes.ts */
export const PREVIEW_FONTS: Record<string, PreviewFontFace> = {
  inter: {
    family: `'Inter', ${FALLBACK_SANS}`,
    href: google("Inter:opsz,wght@14..32,100..900"),
  },
  geist: {
    family: `'Geist', ${FALLBACK_SANS}`,
    href: google("Geist:wght@100..900"),
  },
  "geist-mono": {
    family: `'Geist Mono', ${FALLBACK_MONO}`,
    href: google("Geist+Mono:wght@100..900"),
  },
  "jetbrains-mono": {
    family: `'JetBrains Mono', ${FALLBACK_MONO}`,
    href: google("JetBrains+Mono:wght@100..800"),
  },
  "ibm-plex-sans": {
    family: `'IBM Plex Sans', ${FALLBACK_SANS}`,
    href: google("IBM+Plex+Sans:wght@100..700"),
  },
  "ibm-plex-mono": {
    family: `'IBM Plex Mono', ${FALLBACK_MONO}`,
    href: google("IBM+Plex+Mono:wght@100..700"),
  },
  manrope: {
    family: `'Manrope', ${FALLBACK_SANS}`,
    href: google("Manrope:wght@200..800"),
  },
  "space-grotesk": {
    family: `'Space Grotesk', ${FALLBACK_SANS}`,
    href: google("Space+Grotesk:wght@300..700"),
  },
  inherit: {
    family: "inherit",
    href: null,
  },
};

export function resolvePreviewFont(id: string | undefined | null): PreviewFontFace {
  const key = (id || "inter").toLowerCase();
  return PREVIEW_FONTS[key] ?? PREVIEW_FONTS.inter!;
}

/** Ensure a <link rel="stylesheet"> for each href (idempotent). */
export function ensurePreviewFontLinks(hrefs: string[]) {
  if (typeof document === "undefined") return;
  for (const href of hrefs) {
    if (!href) continue;
    const existing = document.head.querySelectorAll(
      "link[data-dkit-preview-font]",
    );
    let found = false;
    existing.forEach((node) => {
      if (node.getAttribute("data-dkit-preview-font") === href) found = true;
    });
    if (found) continue;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.setAttribute("data-dkit-preview-font", href);
    document.head.appendChild(link);
  }
}
