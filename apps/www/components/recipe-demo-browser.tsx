"use client";

import { Button } from "@/components/ui/button";
import { Expand, ExternalLink, X } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";

export function RecipeDemoBrowser({
  title,
  url,
  host,
}: {
  title: string;
  url: string;
  host: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (expanded) {
      if (!el.open) el.showModal();
    } else if (el.open) {
      el.close();
    }
  }, [expanded]);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);

  return (
    <>
      <div className="mt-4 overflow-hidden rounded-xl border border-border bg-background shadow-sm">
        <BrowserChrome
          host={host}
          url={url}
          onExpand={() => setExpanded(true)}
        />
        {/* Unmount inline iframe while expanded — avoids two live frames. */}
        {!expanded ? (
          <iframe
            title={`${title} demo`}
            src={url}
            className="h-[70vh] w-full bg-background"
            loading="lazy"
          />
        ) : (
          <div className="flex h-[70vh] items-center justify-center text-sm text-muted-foreground">
            Expanded…
          </div>
        )}
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="fixed inset-0 m-0 h-full max-h-none w-full max-w-none border-0 bg-transparent p-0 open:flex open:items-center open:justify-center"
        onClose={() => setExpanded(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setExpanded(false);
        }}
      >
        <div className="flex max-h-[min(96vh,920px)] w-[min(96vw,1280px)] flex-col overflow-hidden rounded-xl border border-border bg-background shadow-2xl">
          <BrowserChrome
            host={host}
            url={url}
            leading={
              <h3
                id={titleId}
                className="sr-only"
              >
                {title} demo
              </h3>
            }
            trailing={
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label="Close"
                onClick={() => setExpanded(false)}
              >
                <X />
              </Button>
            }
          />
          <div className="min-h-0 flex-1">
            {expanded ? (
              <iframe
                title={`${title} demo expanded`}
                src={url}
                className="h-[min(85vh,820px)] w-full bg-background"
              />
            ) : null}
          </div>
        </div>
      </dialog>
    </>
  );
}

function BrowserChrome({
  host,
  url,
  onExpand,
  leading,
  trailing,
}: {
  host: string;
  url: string;
  onExpand?: () => void;
  leading?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-3 py-2">
      {leading}
      <div className="flex items-center gap-1.5" aria-hidden>
        <span className="size-2.5 rounded-full bg-border" />
        <span className="size-2.5 rounded-full bg-border" />
        <span className="size-2.5 rounded-full bg-border" />
      </div>
      <div className="flex min-w-0 flex-1 items-center rounded-md border border-border/80 bg-background px-3 py-1">
        <span className="truncate font-mono text-xs text-muted-foreground">
          {url}
        </span>
        <span className="sr-only">{host}</span>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {onExpand ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="Expand demo"
            onClick={onExpand}
          >
            <Expand />
          </Button>
        ) : null}
        <Button asChild variant="ghost" size="icon-xs">
          <a
            href={url}
            rel="noopener noreferrer"
            target="_blank"
            aria-label="Open full site"
          >
            <ExternalLink />
          </a>
        </Button>
        {trailing}
      </div>
    </div>
  );
}
