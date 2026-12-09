import { JsonLd } from "@/components/json-ld";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { isPremiumRecipe, listRecipes } from "@/lib/recipes";
import {
  breadcrumbJsonLd,
  pageMetadata,
  webPageJsonLd,
} from "@/lib/seo";

const TITLE = "Recipes";
const DESCRIPTION =
  "Full-site starters for Next.js + Directus — install with dkit create, preview a live demo.";
const PATH = "/docs/recipes/";

export const metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
});

export default function RecipesPage() {
  const recipes = listRecipes();

  return (
    <div className="px-6 py-10 lg:px-10">
      <JsonLd
        data={[
          webPageJsonLd({ title: TITLE, description: DESCRIPTION, path: PATH }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Docs", path: "/docs/" },
            { name: TITLE, path: PATH },
          ]),
        ]}
      />
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">
        Recipes
      </h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">
        Multi-module site blueprints. Run{" "}
        <code className="font-mono text-sm">
          npx @kurbo/dkit create &lt;id&gt;
        </code>{" "}
        to scaffold a Next.js app with schema, seed, and a site shell. Live demos
        below use the same modules you install.
      </p>

      <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {recipes.map((r) => (
          <a
            key={r.id}
            href={`/docs/recipes/${r.id}/`}
            className="block no-underline hover:no-underline"
          >
            <Card className="h-full transition-colors hover:border-primary/40">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">{r.title}</CardTitle>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {isPremiumRecipe(r) ? (
                      <Badge variant="secondary">Pro</Badge>
                    ) : null}
                    <Badge variant="outline">v{r.version}</Badge>
                  </div>
                </div>
                <CardDescription>{r.description}</CardDescription>
                <p className="pt-2 font-mono text-sm text-muted-foreground">
                  {r.id}
                  {isPremiumRecipe(r) && r.access?.priceUsd != null
                    ? ` · $${r.access.priceUsd}`
                    : ""}
                </p>
              </CardHeader>
            </Card>
          </a>
        ))}
      </div>
    </div>
  );
}
