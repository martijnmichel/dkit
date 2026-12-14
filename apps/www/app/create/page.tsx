import {
  CreateStudio,
  type CreateRecipeOption,
} from "@/components/create/create-studio";
import { JsonLd } from "@/components/json-ld";
import {
  getRecipe,
  isPremiumRecipe,
  listRecipes,
} from "@/lib/recipes";
import {
  breadcrumbJsonLd,
  pageMetadata,
  webPageJsonLd,
} from "@/lib/seo";
import { CreatePreviewContentSkeleton } from "@/components/create/create-studio-skeleton";
import { normalizePreviewPath } from "@/preview/match-route";
import { RecipePreviewMount } from "@/preview/recipe-mount";
import { Suspense } from "react";

const TITLE = "Create";
const DESCRIPTION =
  "Connect Railway, pick a dkit recipe and theme, deploy Directus on your account. Premium recipes unlock with a one-time license.";
const PATH = "/create/";

export const metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
});

export default async function CreatePage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string; path?: string }>;
}) {
  const sp = await searchParams;
  const previewPath = normalizePreviewPath(sp.path || "/");
  const recipes: CreateRecipeOption[] = listRecipes().map((r) => {
    const full = getRecipe(r.id) ?? r;
    const premium = isPremiumRecipe(full);
    return {
      id: full.id,
      title: full.title,
      description: full.description,
      premium,
      priceUsd: full.access?.priceUsd ?? (premium ? 79 : null),
      demoUrl: full.demoUrl,
      demoHost: full.demo?.host ?? "",
      product: full.access?.product ?? (full.id === "restaurant" ? "recipe-restaurant" : null),
      multilocalesSupported: true,
      directusLicense: full.directusLicense,
      collectionsMono: full.collectionsMono,
      collectionsMultilocale: full.collectionsMultilocale,
      shadcnPreset: full.shadcnPreset,
    };
  });

  const previewRecipeId =
    recipes.find((r) => r.id === sp.preview)?.id ?? recipes[0]?.id ?? "blog";

  return (
    <>
      <JsonLd
        data={[
          webPageJsonLd({
            title: TITLE,
            description: DESCRIPTION,
            path: PATH,
          }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: TITLE, path: PATH },
          ]),
        ]}
      />
      <CreateStudio
        recipes={recipes}
        previewRecipeId={previewRecipeId}
        previewPath={previewPath}
      >
        <Suspense
          key={`${previewRecipeId}:${previewPath}`}
          fallback={<CreatePreviewContentSkeleton />}
        >
          <RecipePreviewMount
            recipeId={previewRecipeId}
            path={previewPath}
          />
        </Suspense>
      </CreateStudio>
    </>
  );
}
