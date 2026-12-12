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

const TITLE = "Create";
const DESCRIPTION =
  "Connect Railway, pick a dkit recipe and theme, deploy Directus on your account. Premium recipes unlock with a one-time license.";
const PATH = "/create/";

export const metadata = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: PATH,
});

export default function CreatePage() {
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
    };
  });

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
      <CreateStudio recipes={recipes} />
    </>
  );
}
