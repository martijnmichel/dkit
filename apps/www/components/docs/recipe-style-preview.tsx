"use client";

import { ThemePanel } from "@/components/create/theme-panel";
import { MorphableRecipePreview } from "@/components/create/morphable-preview";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_CREATE_THEME,
  type CreateThemeState,
} from "@/lib/create/themes";
import { useShadcnThemeVars } from "@/lib/create/use-theme-vars";
import { normalizePreviewPath } from "@/preview/match-route";
import { Palette } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";

export function RecipeStylePreview({
  recipeId,
  title,
  defaultStyle,
  liveDemoUrl,
  liveDemoHost,
  previewPath = "/",
  children,
}: {
  recipeId: string;
  title: string;
  defaultStyle?: string;
  liveDemoUrl?: string;
  liveDemoHost?: string;
  previewPath?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<CreateThemeState>(() => ({
    ...DEFAULT_CREATE_THEME,
    style: defaultStyle || DEFAULT_CREATE_THEME.style,
  }));
  const vars = useShadcnThemeVars(theme);
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const path = normalizePreviewPath(previewPath);

  const navigatePreviewPath = useCallback(
    (next: string) => {
      const qs = new URLSearchParams();
      const p = normalizePreviewPath(next);
      if (p !== "/") qs.set("path", p);
      const suffix = qs.toString() ? `?${qs}` : "";
      router.replace(
        `/docs/recipes/${encodeURIComponent(recipeId)}/${suffix}`,
        { scroll: false },
      );
    },
    [router, recipeId],
  );

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    function onPointer(e: MouseEvent) {
      if (!panelRef.current?.contains(e.target as Node)) setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  return (
    <div className="space-y-4">
      <div className="relative flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold tracking-tight">Style preview</h2>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOpen((v) => !v)}
        >
          <Palette className="size-3.5" />
          Theme
        </Button>
        {open ? (
          <div
            ref={panelRef}
            role="dialog"
            aria-labelledby={titleId}
            className="absolute top-10 right-0 z-30 w-[min(100%,22rem)] rounded-xl border border-border bg-background p-3 shadow-lg"
          >
            <p
              id={titleId}
              className="mb-2 text-xs font-medium text-muted-foreground"
            >
              Session only — does not change the live demo
            </p>
            <ThemePanel theme={theme} onChange={setTheme} />
          </div>
        ) : null}
      </div>
      <MorphableRecipePreview
        recipeId={recipeId}
        title={title}
        theme={theme}
        vars={vars}
        liveDemoUrl={liveDemoUrl}
        liveDemoHost={liveDemoHost}
        previewPath={path}
        onNavigatePath={navigatePreviewPath}
      >
        {children}
      </MorphableRecipePreview>
    </div>
  );
}
