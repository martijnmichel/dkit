import { getMenus, getMenuTree } from "@/lib/dkit/menu";
import { MenuTabsClient } from "./menu-tabs-client";

export async function MenuTabs({ defaultSlug }: { defaultSlug?: string } = {}) {
  const menus = await getMenus();
  const trees = (
    await Promise.all(
      menus.map(async (m) => {
        const tree = await getMenuTree(m.slug ?? m.id);
        return tree ?? { ...m, sections: [] };
      }),
    )
  ).filter(Boolean);

  return <MenuTabsClient trees={trees} defaultSlug={defaultSlug} />;
}
