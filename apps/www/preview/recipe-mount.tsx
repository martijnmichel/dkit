import { loadRecipePreview } from "@/preview/load-recipe";

/** Server-rendered packed recipe route (layout + page) for create/docs morph. */
export async function RecipePreviewMount({
  recipeId,
  path = "/",
}: {
  recipeId: string;
  /** In-preview pathname (`/`, `/blog`, `/blog/my-slug`, …). */
  path?: string;
}) {
  const mod = await loadRecipePreview(recipeId, path);
  if (!mod) {
    return (
      <div className="flex h-[70vh] items-center justify-center p-6 text-sm text-muted-foreground">
        Preview for <code className="mx-1">{recipeId}</code> is not synced. Run{" "}
        <code className="mx-1">pnpm preview:sync-recipes</code>.
      </div>
    );
  }
  const { Page, Layout, params } = mod;
  return (
    <Layout>
      <Page params={Promise.resolve(params)} />
    </Layout>
  );
}
