import { loadRecipePreview } from "@/preview/load-recipe";

/** Server-rendered packed recipe home (layout + page) for create/docs morph. */
export async function RecipePreviewMount({ recipeId }: { recipeId: string }) {
  const mod = await loadRecipePreview(recipeId);
  if (!mod) {
    return (
      <div className="flex h-[70vh] items-center justify-center p-6 text-sm text-muted-foreground">
        Preview for <code className="mx-1">{recipeId}</code> is not synced. Run{" "}
        <code className="mx-1">pnpm preview:sync-recipes</code>.
      </div>
    );
  }
  const { Page, Layout } = mod;
  return (
    <Layout>
      <Page />
    </Layout>
  );
}
