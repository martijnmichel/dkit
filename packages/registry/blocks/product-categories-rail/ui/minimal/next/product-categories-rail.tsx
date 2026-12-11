import {
  getProductCategories,
  productCategoryImageUrl,
} from "@/lib/dkit/products";
import { moduleHref } from "@/lib/dkit/paths";
import { ProductCategoriesRailClient } from "./product-categories-rail-client";

export async function ProductCategoriesRail() {
  const categories = await getProductCategories();
  if (!categories.length) return null;

  const basePath = await moduleHref("products");
  const items = categories.map((c) => ({
    id: c.id,
    title: c.title,
    imageUrl: productCategoryImageUrl(c),
    href: `${basePath.replace(/\/$/, "")}/category/${encodeURIComponent(c.slug)}`,
  }));

  return <ProductCategoriesRailClient items={items} />;
}
