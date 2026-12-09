import { BuyPremiumButton } from "@/components/buy-premium-button";
import { CodeBlock } from "@/components/code-block";
import { JsonLd } from "@/components/json-ld";
import { LicenseSuccessBanner } from "@/components/license-success";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import {
  DIRECTUS_OIG_URL,
  getRecipe,
  isPremiumRecipe,
  listRecipes,
} from "@/lib/recipes";
import {
  breadcrumbJsonLd,
  pageMetadata,
  webPageJsonLd,
} from "@/lib/seo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export function generateStaticParams() {
  return listRecipes().map((r) => ({ id: r.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const recipe = getRecipe(id);
  if (!recipe) return {};
  return pageMetadata({
    title: recipe.title,
    description: recipe.description,
    path: `/docs/recipes/${id}/`,
  });
}

export default async function RecipeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const recipe = getRecipe(id);
  if (!recipe) notFound();

  const path = `/docs/recipes/${id}/`;
  const premium = isPremiumRecipe(recipe);

  return (
    <div className="px-6 py-10 lg:px-10">
      <JsonLd
        data={[
          webPageJsonLd({
            title: recipe.title,
            description: recipe.description,
            path,
          }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Docs", path: "/docs/" },
            { name: "Recipes", path: "/docs/recipes/" },
            { name: recipe.title, path },
          ]),
        ]}
      />

      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          {recipe.title}
        </h1>
        {premium ? <Badge variant="secondary">Pro</Badge> : null}
        <Badge variant="outline">v{recipe.version}</Badge>
      </div>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        {recipe.description}
      </p>

      {recipe.directusLicense ? (
        <Notice variant="warning" className="mt-4 max-w-2xl">
          {recipe.directusLicense === "required"
            ? "Needs a Directus license (Core 25-collection limit)."
            : "Multilocale install needs a Directus license (Core 25-collection limit)."}{" "}
          <a href={DIRECTUS_OIG_URL} rel="noopener noreferrer" target="_blank">
            Request a free Open Innovation Grant
          </a>
          .
        </Notice>
      ) : null}

      {premium ? (
        <section id="pricing" className="mt-10 scroll-mt-24 space-y-4">
          <h2 className="text-lg font-semibold tracking-tight">Pricing</h2>
          <p className="max-w-2xl text-sm text-muted-foreground">
            ${recipe.access?.priceUsd ?? 79} one-time. After checkout you get a
            license key — run{" "}
            <code className="font-mono">npx @kurbo/dkit login</code>, then{" "}
            <code className="font-mono">
              npx @kurbo/dkit create {recipe.id} my-site
            </code>
            .
          </p>
          <BuyPremiumButton
            product={recipe.access?.product ?? "recipe-restaurant"}
            priceUsd={recipe.access?.priceUsd ?? 79}
          />
          <LicenseSuccessBanner />
        </section>
      ) : null}

      <section className="mt-10">
        <h2 className="text-lg font-semibold tracking-tight">Install</h2>
        <CodeBlock className="mt-3">
          {premium
            ? `npx @kurbo/dkit login
npx @kurbo/dkit create ${recipe.id} my-site`
            : `npx @kurbo/dkit create ${recipe.id} my-site`}
        </CodeBlock>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold tracking-tight">Modules</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {recipe.modules.map((m) => (
            <li key={m}>
              <Button asChild variant="outline" size="sm">
                <a href={`/docs/modules/${m}/`}>{m}</a>
              </Button>
            </li>
          ))}
        </ul>
      </section>

      {recipe.demoUrl ? (
        <section className="mt-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Live demo</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Real Next.js app + Directus (seeded).{" "}
                <a
                  href={recipe.demoUrl}
                  rel="noopener noreferrer"
                  target="_blank"
                  className="underline-offset-4 hover:underline"
                >
                  Open full site
                </a>
              </p>
            </div>
            {recipe.cmsUrl ? (
              <Button asChild variant="ghost" size="sm">
                <a
                  href={recipe.cmsUrl}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  Directus
                </a>
              </Button>
            ) : null}
          </div>
          <Card className="mt-4 gap-0 overflow-hidden py-0">
            <CardHeader className="border-b py-3">
              <CardTitle className="text-sm font-medium">
                {recipe.demo?.host ?? recipe.id}
              </CardTitle>
              <CardDescription className="font-mono text-xs">
                {recipe.demoUrl}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <iframe
                title={`${recipe.title} demo`}
                src={recipe.demoUrl}
                className="h-[70vh] w-full bg-background"
                loading="lazy"
              />
            </CardContent>
          </Card>
        </section>
      ) : null}
    </div>
  );
}
