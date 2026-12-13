"use client";

import { MorphableRecipePreview } from "@/components/create/morphable-preview";
import { ThemePanel } from "@/components/create/theme-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { DIRECTUS_OIG_URL } from "@/lib/directus-limits";
import {
  CREATE_FORM_STORAGE_KEY,
  DEFAULT_CREATE_FORM,
  readCreateForm,
  writeCreateForm,
  type CreateFormState,
} from "@/lib/create/form-state";
import { buildPreviewVars } from "@/lib/create/themes";
import { SITE } from "@/lib/seo";
import { cn } from "@/lib/utils";
import {
  Check,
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
  type CSSProperties,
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
        next.theme = {
          ...next.theme,
          style: r.shadcnPreset,
          presetCode: r.shadcnPreset,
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

  const previewVars = useMemo(
    () => buildPreviewVars(form.theme),
    [form.theme],
  );

  const patch = useCallback((partial: Partial<CreateFormState>) => {
    setForm((f) => ({ ...f, ...partial }));
  }, []);

  const selectRecipe = useCallback(
    (r: CreateRecipeOption) => {
      setForm((f) => ({
        ...f,
        recipeId: r.id,
        theme: {
          ...f.theme,
          style: r.shadcnPreset || f.theme.style,
          presetCode: r.shadcnPreset || f.theme.presetCode,
        },
      }));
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

  const canDeploy =
    railwayOk &&
    (!recipe?.premium || Boolean(form.licenseKey.trim())) &&
    (!needsDirectusLicense || Boolean(form.directusLicenseKey.trim())) &&
    !deploying;

  if (!hydrated || !recipe) {
    return (
      <div className="px-6 py-16 text-sm text-muted-foreground">Loading…</div>
    );
  }

  return (
    <div className="relative min-h-[calc(100vh-3.5rem)]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,color-mix(in_oklab,var(--primary)_12%,transparent),transparent_55%)]"
        style={previewVars as CSSProperties}
      />
      <div className="relative grid gap-0 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)]">
        <div className="min-w-0 space-y-6 px-4 py-8 sm:px-6 lg:px-8">
          <header className="space-y-3">
            <p className="text-xs font-medium tracking-[0.14em] text-muted-foreground uppercase">
              Premium create
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              dkit
            </h1>
            <p className="max-w-2xl text-muted-foreground">
              Connect Railway, pick a recipe and theme, deploy Directus + Next
              on your account. No dkit signup.
            </p>
          </header>

          <div style={previewVars as CSSProperties} className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex size-6 rounded-full border border-border"
                style={{ background: "var(--primary)" }}
                title="Primary"
              />
              <span
                className="inline-flex size-6 rounded-full border border-border"
                style={{ background: "var(--secondary)" }}
                title="Secondary"
              />
              <span
                className="inline-flex size-6 rounded-full border border-border"
                style={{ background: "var(--muted)" }}
                title="Muted"
              />
              <span className="text-xs text-muted-foreground">
                {form.theme.style} · {form.theme.baseColor}
                {form.theme.presetCode
                  ? ` · --preset ${form.theme.presetCode}`
                  : ""}
              </span>
            </div>
            <div
              className="rounded-xl border border-border p-3"
              style={{
                background: "var(--card)",
                color: "var(--card-foreground)",
                borderRadius: "var(--radius)",
              }}
            >
              <p className="text-xs text-muted-foreground">Theme preview</p>
              <button
                type="button"
                className="mt-2 rounded-md px-3 py-1.5 text-sm font-medium"
                style={{
                  background: "var(--primary)",
                  color: "var(--primary-foreground)",
                  borderRadius: "var(--radius)",
                }}
              >
                Primary button
              </button>
            </div>

            <MorphableRecipePreview
              recipeId={previewRecipe.id}
              title={previewRecipe.title}
              theme={form.theme}
              liveDemoUrl={previewRecipe.demoUrl || undefined}
              liveDemoHost={previewRecipe.demoHost || undefined}
            >
              {children}
            </MorphableRecipePreview>
          </div>

          {job ? (
            <section className="space-y-3 rounded-xl border border-border bg-background/80 p-4">
              <div className="flex flex-wrap items-center gap-2">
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
              <ol className="max-h-48 space-y-1 overflow-y-auto text-xs text-muted-foreground">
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
                <div className="space-y-3 border-t border-border pt-3 text-sm">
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
                  <p className="text-muted-foreground">
                    Admin {job.result.adminEmail}
                    {job.result.adminPassword
                      ? ` / ${job.result.adminPassword}`
                      : ""}
                  </p>
                  {job.result.zipUrl ? (
                    <Button asChild>
                      <a href={job.result.zipUrl} target="_blank" rel="noreferrer">
                        <Download className="size-4" />
                        Download code zip
                      </a>
                    </Button>
                  ) : null}
                  <pre className="overflow-x-auto rounded-md bg-muted/50 p-3 font-mono text-[11px] leading-relaxed">
                    {job.result.cliHint}
                  </pre>
                </div>
              ) : null}
              {job.status === "failed" ? (
                <p className="text-sm text-destructive" role="alert">
                  {job.error}
                </p>
              ) : null}
            </section>
          ) : null}
        </div>

        <aside className="space-y-6 border-t border-border bg-background/90 px-4 py-8 sm:px-6 lg:sticky lg:top-0 lg:max-h-[100vh] lg:overflow-y-auto lg:border-t-0 lg:border-l lg:px-5">
          <section className="space-y-3">
            <Label>Recipe</Label>
            <div className="grid gap-2">
              {recipes.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => selectRecipe(r)}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-left transition-colors",
                    form.recipeId === r.id
                      ? "border-primary bg-primary/5"
                      : "border-border hover:bg-muted/40",
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{r.title}</span>
                    {r.premium ? (
                      <Badge variant="secondary">${r.priceUsd ?? 79}</Badge>
                    ) : (
                      <Badge variant="outline">Free</Badge>
                    )}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                    {r.description}
                  </p>
                </button>
              ))}
            </div>
          </section>

          {recipe.multilocalesSupported ? (
            <section className="space-y-3">
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border px-3 py-2.5">
                <input
                  type="checkbox"
                  className="mt-1 size-4 accent-primary"
                  checked={form.multilocales}
                  onChange={(e) => patch({ multilocales: e.target.checked })}
                />
                <span>
                  <span className="block text-sm font-medium">
                    Enable multilocales
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Directus content translations on install (same as{" "}
                    <code className="text-[11px]">dkit create --multilocale</code>
                    ).
                  </span>
                </span>
              </label>
              {recipe.directusLicense === "multilocale" && form.multilocales ? (
                <Notice variant="warning">
                  Multilocale install needs a Directus license (Core 25-collection
                  limit; ~{recipe.collectionsMultilocale} tables).{" "}
                  <a
                    href={DIRECTUS_OIG_URL}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    Request a free Open Innovation Grant
                  </a>
                  .
                </Notice>
              ) : null}
              {recipe.directusLicense === "required" ? (
                <Notice variant="warning">
                  Needs a Directus license (Core 25-collection limit; ~
                  {recipe.collectionsMono} tables).{" "}
                  <a
                    href={DIRECTUS_OIG_URL}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    Request a free Open Innovation Grant
                  </a>
                  .
                </Notice>
              ) : null}
              {needsDirectusLicense ? (
                <div className="space-y-1.5">
                  <Label htmlFor="directusLicenseKey">
                    Directus license key
                  </Label>
                  <Input
                    id="directusLicenseKey"
                    placeholder="Directus license key"
                    value={form.directusLicenseKey}
                    onChange={(e) =>
                      patch({ directusLicenseKey: e.target.value })
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Same as CLI{" "}
                    <code className="text-[11px]">--directus-license-key</code>.
                    Or turn off multilocales if that is what pushes you over Core.
                  </p>
                </div>
              ) : null}
            </section>
          ) : null}

          <ThemePanel
            theme={form.theme}
            onChange={(theme) => patch({ theme })}
          />

          <section className="space-y-3">
            <Label htmlFor="projectName">Project name</Label>
            <Input
              id="projectName"
              placeholder={`dkit-${recipe.id}`}
              value={form.projectName}
              onChange={(e) => patch({ projectName: e.target.value })}
            />
            <Label htmlFor="adminEmail">Admin email (optional)</Label>
            <Input
              id="adminEmail"
              type="email"
              placeholder="you@agency.com"
              value={form.adminEmail}
              onChange={(e) => patch({ adminEmail: e.target.value })}
            />
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Label>Railway</Label>
              {railwayOk ? (
                <span className="inline-flex items-center gap-1 text-xs text-primary">
                  <Check className="size-3.5" />
                  {railwayLabel || "Connected"}
                </span>
              ) : null}
            </div>
            {!railwayConfigured ? (
              <p className="text-xs text-muted-foreground">
                Set{" "}
                <code className="text-[11px]">RAILWAY_OAUTH_CLIENT_ID</code> and{" "}
                <code className="text-[11px]">RAILWAY_OAUTH_CLIENT_SECRET</code>{" "}
                (and register redirect{" "}
                <code className="text-[11px]">
                  /api/create/railway/callback
                </code>
                ) to enable Connect.
              </p>
            ) : railwayOk ? (
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => void disconnectRailway()}
              >
                Disconnect Railway
              </Button>
            ) : (
              <Button type="button" className="w-full" asChild>
                <a href="/api/create/railway/start">
                  <TrainFront className="size-4" />
                  Connect Railway
                </a>
              </Button>
            )}
          </section>

          {recipe.premium ? (
            <section className="space-y-3">
              <Label htmlFor="licenseKey">License key</Label>
              <Input
                id="licenseKey"
                placeholder="dkit_…"
                value={form.licenseKey}
                onChange={(e) => patch({ licenseKey: e.target.value })}
              />
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                disabled={buying}
                onClick={buyRecipe}
              >
                {buying
                  ? "Redirecting…"
                  : `Buy ${recipe.title} — $${recipe.priceUsd ?? 79}`}
              </Button>
              {licenseBanner ? (
                <p className="text-xs text-primary">{licenseBanner}</p>
              ) : null}
            </section>
          ) : null}

          <Button
            type="button"
            className="w-full"
            size="lg"
            disabled={!canDeploy}
            onClick={deploy}
          >
            {deploying ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Rocket className="size-4" />
            )}
            {deploying ? "Deploying…" : "Deploy on Railway"}
          </Button>

          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}

          <p className="text-xs text-muted-foreground">
            Deploys Directus + a Next stub on your Railway. Code zip is served
            from your site URL after deploy.
          </p>
        </aside>
      </div>
    </div>
  );
}
