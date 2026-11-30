import { cn } from "@/lib/utils";

/** Product-style panels for homepage why sections — no external images. */
export function WhyVisual({
  id,
  className,
}: {
  id: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-border bg-card shadow-sm",
        className,
      )}
      aria-hidden
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,color-mix(in_oklab,var(--primary)_12%,transparent),transparent_55%)]" />
      <div className="relative p-4 sm:p-5">
        {id === "ship-faster" ? <ShipFasterVisual /> : null}
        {id === "stop-rebuilding" ? <StopRebuildingVisual /> : null}
        {id === "real-stack" ? <RealStackVisual /> : null}
        {id === "own-what-you-install" ? <OwnInstallVisual /> : null}
      </div>
    </div>
  );
}

function Chrome({ title }: { title: string }) {
  return (
    <div className="mb-3 flex items-center gap-2 border-b border-border pb-2">
      <span className="flex gap-1">
        <span className="size-2 rounded-full bg-border" />
        <span className="size-2 rounded-full bg-border" />
        <span className="size-2 rounded-full bg-border" />
      </span>
      <span className="font-mono text-[0.6875rem] text-muted-foreground">
        {title}
      </span>
    </div>
  );
}

function ShipFasterVisual() {
  return (
    <div>
      <Chrome title="terminal" />
      <pre className="overflow-x-auto font-mono text-[0.75rem] leading-relaxed text-foreground/90">
        <span className="text-muted-foreground">$</span> npx @kurbo/dkit add
        blog --seed{"\n"}
        <span className="text-primary">✔</span> schema · posts, authors,
        categories{"\n"}
        <span className="text-primary">✔</span> access · public read{"\n"}
        <span className="text-primary">✔</span> services · lib/dkit/blog.ts
        {"\n"}
        <span className="text-primary">✔</span> ui · blog-list, blog-detail
        {"\n"}
        <span className="text-muted-foreground">Done in 12s</span>
      </pre>
    </div>
  );
}

function StopRebuildingVisual() {
  const projects = [
    { name: "client-a", modules: "blog · pages · contact" },
    { name: "client-b", modules: "blog · settings · nav" },
    { name: "internal", modules: "pages · page-builder" },
  ];
  return (
    <div>
      <Chrome title="projects" />
      <ul className="space-y-2">
        {projects.map((p) => (
          <li
            key={p.name}
            className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background/80 px-3 py-2"
          >
            <span className="font-mono text-sm text-foreground">{p.name}</span>
            <span className="truncate text-xs text-muted-foreground">
              {p.modules}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 font-mono text-[0.6875rem] text-muted-foreground">
        same modules · next repo
      </p>
    </div>
  );
}

function RealStackVisual() {
  const layers = [
    { label: "UI blocks", sub: "Next · shadcn | minimal" },
    { label: "Services", sub: "lib/dkit · typed fetches" },
    { label: "Access", sub: "public + admin policies" },
    { label: "Schema", sub: "collections · relations" },
  ];
  return (
    <div>
      <Chrome title="module slice" />
      <ol className="space-y-2">
        {layers.map((layer, i) => (
          <li
            key={layer.label}
            className="rounded-lg border border-border bg-background/80 px-3 py-2"
            style={{ marginLeft: `${i * 0.35}rem` }}
          >
            <p className="text-sm font-medium text-foreground">{layer.label}</p>
            <p className="text-xs text-muted-foreground">{layer.sub}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function OwnInstallVisual() {
  const files = [
    "lib/dkit/client.ts",
    "lib/dkit/blog.ts",
    "lib/dkit/config.ts",
    "components/dkit/blog-list.tsx",
    "components/dkit/blog-detail.tsx",
    "dkit.json",
  ];
  return (
    <div>
      <Chrome title="your-repo" />
      <ul className="space-y-1.5 font-mono text-[0.75rem]">
        {files.map((f) => (
          <li key={f} className="flex items-center gap-2 text-foreground/90">
            <span className="text-primary">▸</span>
            {f}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">
        In git · editable · yours after install
      </p>
    </div>
  );
}
