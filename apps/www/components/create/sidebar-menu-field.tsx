"use client";

import { cn } from "@/lib/utils";
import { Check, ChevronRight } from "lucide-react";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export type SidebarMenuOption = {
  value: string;
  label?: string;
  description?: string;
  /** Optional swatch for color fields */
  swatch?: string;
};

/**
 * Shadcn-create style field: click the row → panel opens to the right of the sidebar.
 */
export function SidebarMenuField({
  label,
  value,
  displayValue,
  open,
  onOpenChange,
  options,
  onSelect,
  children,
  className,
  live,
}: {
  label: string;
  value?: string;
  displayValue?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  options?: readonly SidebarMenuOption[] | readonly string[];
  onSelect?: (value: string) => void;
  /** Custom panel body (text inputs, recipe cards, …) */
  children?: ReactNode;
  className?: string;
  /** Field streams into the morphable recipe preview. */
  live?: boolean;
}) {
  const panelId = useId();
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useLayoutEffect(() => {
    if (!open || !btnRef.current) return;
    function place() {
      const r = btnRef.current!.getBoundingClientRect();
      const panelH = panelRef.current?.offsetHeight ?? 320;
      const maxTop = window.innerHeight - panelH - 12;
      setPos({
        top: Math.max(12, Math.min(r.top, maxTop)),
        left: r.right + 8,
      });
    }
    place();
    // Re-measure after paint once panel height is known
    const raf = requestAnimationFrame(place);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onOpenChange(false);
    }
    function onPointer(e: MouseEvent) {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      onOpenChange(false);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
    };
  }, [open, onOpenChange]);

  const normalized: SidebarMenuOption[] = (options ?? []).map((o) =>
    typeof o === "string" ? { value: o, label: o } : o,
  );

  return (
    <div className={cn("relative", className)}>
      <button
        ref={btnRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => onOpenChange(!open)}
        className={cn(
          "flex w-full items-center gap-2 rounded-md border border-border bg-background/40 px-3 py-2.5 text-left text-sm transition-colors",
          open
            ? "border-ring bg-muted text-foreground"
            : "text-foreground hover:bg-muted/60",
        )}
      >
        <span className="min-w-0 flex-1 truncate text-muted-foreground">
          {label}
          {live ? (
            <span className="ml-1.5 text-[10px] font-normal tracking-normal text-primary normal-case">
              (live)
            </span>
          ) : null}
        </span>
        <span className="max-w-[45%] truncate font-medium">
          {displayValue ?? value}
        </span>
        <ChevronRight
          className={cn(
            "size-3.5 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-90",
          )}
        />
      </button>

      {open && mounted
        ? createPortal(
            <div
              ref={panelRef}
              id={panelId}
              role="dialog"
              aria-label={label}
              style={{ top: pos.top, left: pos.left }}
              className="dark fixed z-[200] w-[min(22rem,calc(100vw-19rem))] rounded-xl border border-border bg-popover p-2 text-popover-foreground shadow-lg"
            >
              {children ? (
                children
              ) : (
                <ul className="max-h-[min(24rem,70vh)] space-y-0.5 overflow-y-auto">
                  {normalized.map((opt) => {
                    const selected = opt.value === value;
                    return (
                      <li key={opt.value}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelect?.(opt.value);
                            onOpenChange(false);
                          }}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors",
                            selected
                              ? "bg-accent text-accent-foreground"
                              : "hover:bg-muted",
                          )}
                        >
                          {opt.swatch ? (
                            <span
                              className="size-3.5 shrink-0 rounded-full border border-border"
                              style={{ background: opt.swatch }}
                              aria-hidden
                            />
                          ) : null}
                          <span className="min-w-0 flex-1 truncate">
                            {opt.label ?? opt.value}
                            {opt.description ? (
                              <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                                {opt.description}
                              </span>
                            ) : null}
                          </span>
                          {selected ? (
                            <Check className="size-3.5 shrink-0" />
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
