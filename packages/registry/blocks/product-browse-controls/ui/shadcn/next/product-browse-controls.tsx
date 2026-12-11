import { getProductCategories } from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";
import { ProductBrowseControlsClient } from "./product-browse-controls-client";

export async function ProductBrowseControls({
  categorySlug,
}: {
  categorySlug?: string;
} = {}) {
  const categories = await getProductCategories();
  const basePath = await moduleHref("products");
  return (
    <ProductBrowseControlsClient
      basePath={basePath}
      categorySlug={categorySlug}
      categories={categories.map((c) => ({ slug: c.slug, title: c.title }))}
    />
  );
}
