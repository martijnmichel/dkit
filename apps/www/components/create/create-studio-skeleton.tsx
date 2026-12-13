import { cn } from "@/lib/utils";

function Bone({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-muted", className)}
      aria-hidden
    />
  );
}

/** Hero / page content bones (inside an existing browser chrome). */
export function CreatePreviewContentSkeleton({
  className,
}: {
  className?: string;
}) {
  return (
    <div
      className={cn(
        "min-h-full space-y-6 bg-background p-6 md:p-10",
        className,
      )}
      aria-busy
      aria-label="Loading preview"
    >
      <div className="flex items-center justify-between gap-4">
        <Bone className="h-5 w-28" />
        <div className="flex gap-2">
          <Bone className="h-4 w-12" />
          <Bone className="h-4 w-12" />
          <Bone className="h-4 w-12" />
        </div>
      </div>
      <div className="space-y-3 pt-10 md:pt-16">
        <Bone className="h-10 w-[min(100%,28rem)] md:h-14" />
        <Bone className="h-4 w-[min(100%,20rem)]" />
        <div className="flex gap-2 pt-2">
          <Bone className="h-9 w-28" />
          <Bone className="h-9 w-28" />
        </div>
      </div>
      <div className="grid gap-3 pt-16 md:grid-cols-3">
        <Bone className="h-24" />
        <Bone className="h-24" />
        <Bone className="h-24" />
      </div>
    </div>
  );
}

/** Browser chrome + content bones (standalone preview pane). */
export function CreatePreviewSkeleton({
  className,
  fill = false,
}: {
  className?: string;
  fill?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden rounded-xl border border-border bg-background shadow-sm",
        fill ? "h-full min-h-0" : "h-[70vh]",
        className,
      )}
      aria-busy
      aria-label="Loading preview"
    >
      <div className="flex shrink-0 items-center gap-2 border-b border-border bg-muted/40 px-3 py-2">
        <div className="flex items-center gap-1.5" aria-hidden>
          <span className="size-2.5 rounded-full bg-border" />
          <span className="size-2.5 rounded-full bg-border" />
          <span className="size-2.5 rounded-full bg-border" />
        </div>
        <Bone className="h-7 flex-1" />
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        <CreatePreviewContentSkeleton />
      </div>
    </div>
  );
}

/** Full create studio shell — left sidebar + browser (hydration / page load). */
export function CreateStudioSkeleton() {
  return (
    <div
      className="relative flex h-[calc(100dvh-3.5rem)] gap-3 overflow-hidden bg-background p-3"
      aria-busy
      aria-label="Loading create studio"
    >
      <aside className="dark flex h-full w-72 shrink-0 flex-col overflow-hidden rounded-xl border border-border bg-background text-foreground shadow-md">
        <div className="min-h-0 flex-1 space-y-2 overflow-hidden px-2.5 py-3">
          <Bone className="mb-1 h-3 w-14" />
          {Array.from({ length: 12 }).map((_, i) => (
            <div
              key={i}
              className="flex items-center gap-2 rounded-md border border-border px-3 py-2.5"
            >
              <Bone className="h-3.5 w-16" />
              <Bone className="ml-auto h-3.5 w-20" />
            </div>
          ))}
        </div>
        <div className="shrink-0 border-t border-border p-3">
          <Bone className="h-10 w-full rounded-md" />
        </div>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <div className="min-h-0 flex-1">
          <CreatePreviewSkeleton fill />
        </div>
      </main>
    </div>
  );
}
