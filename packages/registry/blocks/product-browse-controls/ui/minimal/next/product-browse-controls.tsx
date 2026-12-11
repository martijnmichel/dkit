import { getProductCategories } from "@/lib/dkit/products";
import { ProductBrowseControlsClient } from "./product-browse-controls-client";

export async function ProductBrowseControls() {
  const categories = await getProductCategories();
  return (
    <ProductBrowseControlsClient
      categories={categories.map((c) => ({ slug: c.slug, title: c.title }))}
    />
  );
}
