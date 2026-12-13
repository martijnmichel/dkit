"use client";

import { CreateStudioSkeleton } from "@/components/create/create-studio-skeleton";
import { MorphableRecipePreview } from "@/components/create/morphable-preview";
import { SidebarMenuField } from "@/components/create/sidebar-menu-field";
import { ThemePanel } from "@/components/create/theme-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { DIRECTUS_OIG_URL } from "@/lib/directus-limits";
import { buildCreateCliCommand } from "@/lib/create/cli-command";
import {
  CREATE_FORM_STORAGE_KEY,
  DEFAULT_CREATE_FORM,
  readCreateForm,
  writeCreateForm,
  type CreateFormState,
} from "@/lib/create/form-state";
import { encodeThemePresetCode } from "@/lib/create/themes";
import { SITE } from "@/lib/seo";
import { useShadcnThemeVars } from "@/lib/create/use-theme-vars";
import { cn } from "@/lib/utils";
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Rocket,
  TrainFront,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type CreateRecipeOption = {
  id: string;
  title: string;
  description: string;
  premium: boolean;
  priceUsd: number | null;
  demoUrl: string;
  demoHost: string;
  product: string | null;
  multilocalesSupported: boolean;
  /** Same estimate as docs recipe pages (Core 25-collection limit). */
  directusLicense: "required" | "multilocale" | null;
  collectionsMono: number;
  collectionsMultilocale: number;
  shadcnPreset?: string;
};

type JobView = {
  id: string;
  status: "queued" | "running" | "succeeded" | "failed";
  steps: Array<{ step: string; message: string; url?: string }>;
  error?: string;
  result?: {
    cmsUrl: string;
    siteUrl?: string;
    zipUrl?: string;
    dashboardUrl: string;
    adminEmail: string;
    adminPassword?: string;
    cliHint: string;
  };
};

export function CreateStudio({
  recipes,
  previewRecipeId,
  children,
}: {
  recipes: CreateRecipeOption[];
  /** Server-synced recipe id for the morph mount (`?preview=`). */
  previewRecipeId: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [form, setForm] = useState<CreateFormState>(DEFAULT_CREATE_FORM);
  const [hydrated, setHydrated] = useState(false);
  const [railwayConfigured, setRailwayConfigured] = useState(true);
  const [railwayOk, setRailwayOk] = useState(false);
  const [railwayLabel, setRailwayLabel] = useState<string | null>(null);
  const [buying, setBuying] = useState(false);
  const [deploying, setDeploying] = useState(false);
  const [job, setJob] = useState<JobView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [licenseBanner, setLicenseBanner] = useState<string | null>(null);
  const [cliCopied, setCliCopied] = useState(false);
  /** License strip under the sidebar fields — open by default. */
  const [licenseOpen, setLicenseOpen] = useState(true);
  /** One flyout at a time (recipe / theme fields / project / …). */
  const [openMenu, setOpenMenu] = useState<string | null>(null);

  const refreshRailwaySession = useCallback(async () => {
    try {
      const res = await fetch("/api/create/railway/session");
      const data = (await res.json()) as {
        configured?: boolean;
        connected?: boolean;
        workspaceName?: string | null;
      };
      setRailwayConfigured(data.configured !== false);
      setRailwayOk(Boolean(data.connected));
      setRailwayLabel(data.workspaceName || (data.connected ? "Connected" : null));
    } catch {
      setRailwayOk(false);
    }
  }, []);

  useEffect(() => {
    const saved = readCreateForm();
    // URL `?preview=` wins when present; otherwise restore session recipe into the URL.
    const fromUrl = previewRecipeId;
    const next = {
      ...saved,
      recipeId: fromUrl || saved.recipeId,
    };
    if (saved.recipeId !== next.recipeId && fromUrl) {
      // Keep theme style aligned with the previewed recipe when URL drove the pick.
      const r = recipes.find((x) => x.id === next.recipeId);
      if (r?.shadcnPreset) {
        const theme = {
          ...next.theme,
          style: r.shadcnPreset,
        };
        next.theme = {
          ...theme,
          presetCode: encodeThemePresetCode(theme),
        };
      }
    }
    setForm(next);
    setHydrated(true);
    if (!new URLSearchParams(window.location.search).get("preview") && next.recipeId) {
      router.replace(`/create/?preview=${encodeURIComponent(next.recipeId)}`, {
        scroll: false,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hydrate once
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    writeCreateForm(form);
  }, [form, hydrated]);

  useEffect(() => {
    void refreshRailwaySession();
  }, [refreshRailwaySession]);

  // Stripe / Railway return query
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);

    if (params.get("railway") === "connected") {
      void refreshRailwaySession();
      window.history.replaceState({}, "", "/create/");
    }
    const railwayError = params.get("railway_error");
    if (railwayError) {
      setError(`Railway: ${railwayError}`);
      window.history.replaceState({}, "", "/create/");
    }

    if (params.get("canceled") === "1") {
      setError("Checkout canceled — form preserved.");
      window.history.replaceState({}, "", "/create/");
      return;
    }
    if (params.get("licensed") !== "1") return;
    const sessionId = params.get("session_id");
    if (!sessionId) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `${SITE.registryApi}/registry/v1/checkout/${encodeURIComponent(sessionId)}/license`,
        );
        const data = (await res.json()) as {
          licenseKey?: string;
          error?: string;
        };
        if (!res.ok || !data.licenseKey) {
          throw new Error(data.error || "Could not load license");
        }
        if (cancelled) return;
        setForm((f) => ({ ...f, licenseKey: data.licenseKey! }));
        setLicenseBanner(
          "Purchase complete — license attached. Deploy when ready.",
        );
        window.history.replaceState({}, "", "/create/");
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : String(e));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshRailwaySession]);

  const recipe = useMemo(
    () => recipes.find((r) => r.id === form.recipeId) ?? recipes[0],
    [form.recipeId, recipes],
  );

  const previewRecipe = useMemo(
    () => recipes.find((r) => r.id === previewRecipeId) ?? recipe,
    [previewRecipeId, recipes, recipe],
  );

  const previewVars = useShadcnThemeVars(form.theme);

  const cliCommand = useMemo(
    () =>
      buildCreateCliCommand({
        recipeId: form.recipeId,
        theme: form.theme,
        licenseKey: form.licenseKey,
        directory: form.projectName || undefined,
      }),
    [form.recipeId, form.theme, form.licenseKey, form.projectName],
  );

  const copyCliCommand = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(cliCommand);
      setCliCopied(true);
      window.setTimeout(() => setCliCopied(false), 2000);
    } catch {
      /* clipboard may be denied */
    }
  }, [cliCommand]);

  const patch = useCallback((partial: Partial<CreateFormState>) => {
    setForm((f) => ({ ...f, ...partial }));
  }, []);

  const selectRecipe = useCallback(
    (r: CreateRecipeOption) => {
      setForm((f) => {
        const theme = {
          ...f.theme,
          style: r.shadcnPreset || f.theme.style,
        };
        return {
          ...f,
          recipeId: r.id,
          theme: {
            ...theme,
            presetCode: encodeThemePresetCode(theme),
          },
        };
      });
      router.replace(`/create/?preview=${encodeURIComponent(r.id)}`, {
        scroll: false,
      });
    },
    [router],
  );

  async function disconnectRailway() {
    await fetch("/api/create/railway/session", { method: "DELETE" });
    setRailwayOk(false);
    setRailwayLabel(null);
  }

  async function buyRecipe() {
    if (!recipe?.premium) return;
    setBuying(true);
    setError(null);
    try {
      writeCreateForm(form);
      sessionStorage.setItem(CREATE_FORM_STORAGE_KEY, JSON.stringify(form));
      const res = await fetch("/api/create/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipeId: recipe.id,
          product: recipe.product ?? undefined,
          returnPath: "/create/",
        }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || "Checkout failed");
      }
      window.location.href = data.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBuying(false);
    }
  }

  async function deploy() {
    if (!recipe) return;
    setDeploying(true);
    setError(null);
    setJob(null);
    try {
      const res = await fetch("/api/create/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipeId: recipe.id,
          projectName: form.projectName || undefined,
          licenseKey: form.licenseKey || undefined,
          directusLicenseKey: form.directusLicenseKey || undefined,
          adminEmail: form.adminEmail || undefined,
          multilocales: form.multilocales,
          theme: form.theme,
        }),
      });
      const data = (await res.json()) as JobView & { error?: string };
      if (!res.ok) throw new Error(data.error || "Deploy failed");
      setJob(data);
      pollJob(data.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setDeploying(false);
    }
  }

  function pollJob(id: string) {
    const tick = async () => {
      try {
        const res = await fetch(`/api/create/jobs/${encodeURIComponent(id)}`);
        const data = (await res.json()) as JobView & { error?: string };
        if (!res.ok) throw new Error(data.error || "Job missing");
        setJob(data);
        if (data.status === "queued" || data.status === "running") {
          window.setTimeout(tick, 2500);
          return;
        }
        setDeploying(false);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        setDeploying(false);
      }
    };
    void tick();
  }

  const needsDirectusLicense =
    recipe?.directusLicense === "required" ||
    (recipe?.directusLicense === "multilocale" && form.multilocales);

  const needsLicense =
    Boolean(recipe?.premium) && !form.licenseKey.trim();

  type PrimaryAction = "buy" | "connect" | "deploy";
  const primaryAction: PrimaryAction = needsLicense
    ? "buy"
    : !railwayOk
      ? "connect"
      : "deploy";

  const primaryBusy = buying || deploying;
  const primaryDisabled =
    primaryBusy ||
    (primaryAction === "connect" && !railwayConfigured) ||
    (primaryAction === "deploy" &&
      needsDirectusLicense &&
      !form.directusLicenseKey.trim());

  if (!hydrated || !recipe) {
    return <CreateStudioSkeleton />;
  }

  return (
    <div className="relative flex h-[calc(100dvh-3.5rem)] gap-3 overflow-hidden bg-background p-3">
      {/* Floating dark create sidebar over white page chrome */}
      <aside className="dark relative z-30 flex h-full w-72 shrink-0 flex-col overflow-hidden rounded-xl border border-border bg-background text-foreground shadow-md">
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overflow-x-visible px-2.5 py-3">
          <p className="px-2.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
            Create
          </p>

          <SidebarMenuField
            label="Recipe"
            value={recipe.id}
            displayValue={recipe.title}
            open={openMenu === "recipe"}
            onOpenChange={(o) => setOpenMenu(o ? "recipe" : null)}
          >
            <ul className="max-h-[min(28rem,70vh)] space-y-0.5 overflow-y-auto">
              {recipes.map((r) => {
                const selected = form.recipeId === r.id;
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => {
                        selectRecipe(r);
                        setOpenMenu(null);
                      }}
                      className={cn(
                        "flex w-full flex-col gap-0.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors",
                        selected
                          ? "bg-accent text-accent-foreground"
                          : "hover:bg-muted",
                      )}
                    >
                      <span className="flex items-center gap-2 font-medium">
                        {r.title}
                        {r.premium ? (
                          <Badge variant="secondary" className="text-[10px]">
                            ${r.priceUsd ?? 79}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px]">
                            Free
                          </Badge>
                        )}
                      </span>
                      <span className="line-clamp-2 text-xs text-muted-foreground">
                        {r.description}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </SidebarMenuField>

          {recipe.multilocalesSupported ? (
            <SidebarMenuField
              label="Locales"
              value={form.multilocales ? "Multilocale" : "Single"}
              open={openMenu === "locales"}
              onOpenChange={(o) => setOpenMenu(o ? "locales" : null)}
            >
              <div className="space-y-3 p-1">
                <button
                  type="button"
                  onClick={() => {
                    patch({ multilocales: !form.multilocales });
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-md px-2.5 py-2 text-sm hover:bg-muted",
                  )}
                >
                  Enable multilocales
                  <span className="text-xs text-muted-foreground">
                    {form.multilocales ? "On" : "Off"}
                  </span>
                </button>
                {recipe.directusLicense === "multilocale" &&
                form.multilocales ? (
                  <Notice variant="warning">
                    Needs a Directus license (~{recipe.collectionsMultilocale}{" "}
                    tables).{" "}
                    <a
                      href={DIRECTUS_OIG_URL}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      Open Innovation Grant
                    </a>
                  </Notice>
                ) : null}
                {recipe.directusLicense === "required" ? (
                  <Notice variant="warning">
                    Needs a Directus license (~{recipe.collectionsMono} tables).{" "}
                    <a
                      href={DIRECTUS_OIG_URL}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      Open Innovation Grant
                    </a>
                  </Notice>
                ) : null}
              </div>
            </SidebarMenuField>
          ) : null}

          <ThemePanel
            theme={form.theme}
            onChange={(theme) => patch({ theme })}
            openMenu={openMenu}
            onOpenMenu={setOpenMenu}
          />

          <SidebarMenuField
            label="Project"
            value={form.projectName || `dkit-${recipe.id}`}
            open={openMenu === "project"}
            onOpenChange={(o) => setOpenMenu(o ? "project" : null)}
          >
            <div className="space-y-3 p-1">
              <Input
                placeholder={`dkit-${recipe.id}`}
                value={form.projectName}
                onChange={(e) => patch({ projectName: e.target.value })}
              />
            </div>
          </SidebarMenuField>
        </div>

        <div className="shrink-0 space-y-2 border-t border-border p-3">
          <div className="rounded-md border border-border bg-background/40">
            <button
              type="button"
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-muted-foreground"
              aria-expanded={licenseOpen}
              onClick={() => setLicenseOpen((o) => !o)}
            >
              <span className="flex-1">License</span>
              <ChevronDown
                className={cn(
                  "size-3.5 shrink-0 transition-transform",
                  licenseOpen && "rotate-180",
                )}
              />
            </button>
            {licenseOpen ? (
              <div className="space-y-2 border-t border-border px-3 py-2.5">
                <Input
                  placeholder="dkit license (dkit_…)"
                  value={form.licenseKey}
                  onChange={(e) => patch({ licenseKey: e.target.value })}
                />
                <Input
                  placeholder="Directus license key"
                  value={form.directusLicenseKey}
                  onChange={(e) =>
                    patch({ directusLicenseKey: e.target.value })
                  }
                />
                <Input
                  type="email"
                  placeholder="Admin email (optional)"
                  value={form.adminEmail}
                  onChange={(e) => patch({ adminEmail: e.target.value })}
                />
              </div>
            ) : null}
          </div>

          {primaryAction === "connect" ? (
            primaryDisabled ? (
              <Button type="button" className="w-full" size="lg" disabled>
                <TrainFront className="size-4" />
                Connect to Railway
              </Button>
            ) : (
              <Button className="w-full" size="lg" asChild>
                <a href="/api/create/railway/start">
                  <TrainFront className="size-4" />
                  Connect to Railway
                </a>
              </Button>
            )
          ) : (
            <Button
              type="button"
              className="w-full"
              size="lg"
              disabled={primaryDisabled}
              onClick={
                primaryAction === "buy"
                  ? () => void buyRecipe()
                  : () => void deploy()
              }
            >
              {primaryBusy ? (
                <Loader2 className="size-4 animate-spin" />
              ) : primaryAction === "deploy" ? (
                <Rocket className="size-4" />
              ) : null}
              {primaryAction === "buy"
                ? buying
                  ? "Redirecting…"
                  : `Buy license — $${recipe.priceUsd ?? 79}`
                : deploying
                  ? "Deploying…"
                  : "Deploy"}
            </Button>
          )}
          {primaryAction === "deploy" && railwayOk ? (
            <button
              type="button"
              className="w-full text-center text-[10px] text-muted-foreground underline-offset-2 hover:underline"
              onClick={() => void disconnectRailway()}
            >
              Connected{railwayLabel ? ` · ${railwayLabel}` : ""} · Disconnect
            </button>
          ) : null}
          {!railwayConfigured && primaryAction === "connect" ? (
            <p className="text-[10px] text-muted-foreground">
              Railway OAuth is not configured on this site.
            </p>
          ) : null}
          {licenseBanner ? (
            <p className="text-xs text-primary">{licenseBanner}</p>
          ) : null}
          {error ? (
            <p className="text-xs text-destructive" role="alert">
              {error}
            </p>
          ) : null}

          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted-foreground">
                Or install with CLI
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 gap-1 px-2 text-xs"
                onClick={copyCliCommand}
                aria-label={cliCopied ? "Copied" : "Copy CLI command"}
              >
                {cliCopied ? (
                  <Check className="size-3.5" />
                ) : (
                  <Copy className="size-3.5" />
                )}
                {cliCopied ? "Copied" : "Copy"}
              </Button>
            </div>
            <pre className="max-h-24 overflow-auto rounded-md border border-border bg-muted/40 p-2 font-mono text-[10px] leading-relaxed text-foreground whitespace-pre-wrap break-all">
              {cliCommand}
            </pre>
          </div>
        </div>
      </aside>

      {/* Browser fills remaining viewport */}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <div className="min-h-0 flex-1">
          <MorphableRecipePreview
            recipeId={previewRecipe.id}
            title={previewRecipe.title}
            theme={form.theme}
            vars={previewVars}
            fill
            liveDemoUrl={previewRecipe.demoUrl || undefined}
            liveDemoHost={previewRecipe.demoHost || undefined}
          >
            {children}
          </MorphableRecipePreview>
        </div>

        {job ? (
          <section className="max-h-40 shrink-0 overflow-y-auto border-t border-border bg-background px-4 py-3">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold">Deploy progress</h2>
              <Badge
                variant={
                  job.status === "succeeded"
                    ? "default"
                    : job.status === "failed"
                      ? "destructive"
                      : "secondary"
                }
              >
                {job.status}
              </Badge>
            </div>
            <ol className="space-y-1 text-xs text-muted-foreground">
              {job.steps.map((s, i) => (
                <li key={`${i}-${s.step}-${s.message.slice(0, 24)}`}>
                  <span className="font-medium text-foreground">{s.step}</span>
                  {" — "}
                  {s.message}
                  {s.url ? (
                    <>
                      {" "}
                      <a href={s.url} target="_blank" rel="noreferrer">
                        open
                      </a>
                    </>
                  ) : null}
                </li>
              ))}
            </ol>
            {job.status === "succeeded" && job.result ? (
              <div className="mt-2 space-y-2 border-t border-border pt-2 text-sm">
                {job.result.siteUrl ? (
                  <p>
                    Site:{" "}
                    <a
                      href={job.result.siteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1"
                    >
                      {job.result.siteUrl}
                      <ExternalLink className="size-3.5" />
                    </a>
                  </p>
                ) : null}
                <p>
                  CMS:{" "}
                  <a
                    href={job.result.cmsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1"
                  >
                    {job.result.cmsUrl}
                    <ExternalLink className="size-3.5" />
                  </a>
                </p>
                {job.result.zipUrl ? (
                  <Button asChild size="sm">
                    <a
                      href={job.result.zipUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Download className="size-4" />
                      Download code zip
                    </a>
                  </Button>
                ) : null}
              </div>
            ) : null}
            {job.status === "failed" ? (
              <p className="mt-2 text-sm text-destructive" role="alert">
                {job.error}
              </p>
            ) : null}
          </section>
        ) : null}
      </main>
    </div>
  );
}
