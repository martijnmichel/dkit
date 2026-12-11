import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DIRECTUS_E2E_MAJOR,
  DIRECTUS_STATIC_TOKEN,
  DIRECTUS_URL,
  collectionHasItems,
  ensureStaticAdminToken,
  fetchDirectusVersionHint,
  isDirectusE2EEnabled,
  listCollectionNames,
  waitForDirectus,
} from "../../test/helpers/directus-harness.js";
import {
  copyFixture,
  exists,
  readJson,
  readText,
  runDkit,
} from "../../test/helpers/install-harness.js";
import { localPremiumItemDir } from "./premium-fetch.js";

const enabled = isDirectusE2EEnabled();
const canTestPremium = Boolean(
  process.env.DKIT_LICENSE_KEY || localPremiumItemDir("page-builder"),
);
const suiteLabel = DIRECTUS_E2E_MAJOR
  ? `dkit Directus ${DIRECTUS_E2E_MAJOR} e2e (install + update)`
  : "dkit Directus e2e (install + update)";

async function prepareDirectus(): Promise<string> {
  await waitForDirectus();
  const token = await ensureStaticAdminToken();
  if (DIRECTUS_E2E_MAJOR) {
    const hint = await fetchDirectusVersionHint(DIRECTUS_URL, token);
    if (hint) {
      const major = Number(hint.split(".")[0]);
      assert.equal(
        major,
        DIRECTUS_E2E_MAJOR,
        `expected Directus ${DIRECTUS_E2E_MAJOR} at ${DIRECTUS_URL}, got ${hint}`,
      );
    }
  }
  return token;
}

describe(suiteLabel, { skip: !enabled, concurrency: false }, () => {
  it("init + add blog --seed writes files and schema, re-add updates cleanly", async () => {
    const token = await prepareDirectus();
    const root = copyFixture("next-minimal");

    const init = runDkit(root, [
      "init",
      "--yes",
      "--ui",
      "minimal",
      "--url",
      DIRECTUS_URL,
      "--token",
      token,
    ]);
    assert.equal(
      init.status,
      0,
      `init failed:\n${init.stdout}\n${init.stderr}`,
    );
    assert.ok(exists(root, "dkit.json"));
    assert.ok(exists(root, "lib/dkit/client.ts"));
    assert.ok(exists(root, ".env.local"));
    assert.match(readText(root, ".env.local"), /DIRECTUS_TOKEN/);

    const add = runDkit(root, [
      "add",
      "blog",
      "--seed",
      "--force",
      "--yes",
      "--path",
      "/blog",
      "--prefix",
      "e2e_",
    ]);
    assert.equal(
      add.status,
      0,
      `add blog failed:\n${add.stdout}\n${add.stderr}`,
    );

    assert.ok(exists(root, "lib/dkit/blog.ts"));
    assert.ok(exists(root, "components/dkit/blog/list.tsx"));
    assert.ok(exists(root, "app/blog/page.tsx"));
    assert.ok(exists(root, "app/blog/[slug]/page.tsx"));

    const config = readJson<{
      collectionPrefix?: string;
      modules?: { blog?: { basePath?: string; blocks?: string[] } };
    }>(root, "dkit.json");
    assert.equal(config.collectionPrefix, "e2e_");
    assert.equal(config.modules?.blog?.basePath, "/blog");
    assert.ok(config.modules?.blog?.blocks?.includes("blog-list"));

    const collections = await listCollectionNames(DIRECTUS_URL, token);
    for (const name of ["e2e_posts", "e2e_authors", "e2e_categories"]) {
      assert.ok(collections.includes(name), `missing collection ${name}`);
    }
    assert.equal(
      await collectionHasItems("e2e_posts", DIRECTUS_URL, token),
      true,
      "expected seeded posts",
    );

    // Update / re-install path: force UI + schema merge again (no seed)
    const update = runDkit(root, [
      "add",
      "blog",
      "--force",
      "--yes",
      "--path",
      "/blog",
      "--prefix",
      "e2e_",
      "--template",
      "list=blog-list-cards",
    ]);
    assert.equal(
      update.status,
      0,
      `re-add blog failed:\n${update.stdout}\n${update.stderr}`,
    );
    assert.ok(exists(root, "components/dkit/blog/list-cards.tsx"));
    const updated = readJson<{
      modules?: { blog?: { slots?: Record<string, string>; blocks?: string[] } };
    }>(root, "dkit.json");
    assert.ok(updated.modules?.blog?.blocks?.includes("blog-list-cards"));
    assert.equal(updated.modules?.blog?.slots?.list, "blog-list-cards");
    assert.match(
      readText(root, "app/blog/page.tsx"),
      /list-cards/,
    );
  });

  it("init multilocales + add blog installs locale-aware lib and collections", async () => {
    const token = await prepareDirectus();
    const root = copyFixture("next-intl-minimal");

    const init = runDkit(root, [
      "init",
      "--yes",
      "--ui",
      "minimal",
      "--multilocale",
      "--locale-adapter",
      "next-intl",
      "--url",
      DIRECTUS_URL,
      "--token",
      token,
    ]);
    assert.equal(
      init.status,
      0,
      `init multilocales failed:\n${init.stdout}\n${init.stderr}`,
    );

    const add = runDkit(root, [
      "add",
      "blog",
      "--seed",
      "--force",
      "--yes",
      "--path",
      "/blog",
      "--prefix",
      "ml_",
    ]);
    assert.equal(
      add.status,
      0,
      `add multilocales blog failed:\n${add.stdout}\n${add.stderr}`,
    );

    assert.match(readText(root, "lib/dkit/blog.ts"), /@\/lib\/dkit\/i18n/);
    assert.ok(exists(root, "app/[locale]/blog/page.tsx"));

    const collections = await listCollectionNames(DIRECTUS_URL, token);
    assert.ok(collections.includes("ml_posts"));
    assert.ok(
      collections.includes("languages") ||
        collections.includes("ml_posts_translations") ||
        collections.some((c) => c.includes("translations")),
      `expected translations-related collections, got: ${collections.filter((c) => c.startsWith("ml_") || c === "languages").join(", ")}`,
    );
  });

  it(
    "adds premium page-builder when license or local submodule is available",
    { skip: !enabled || !canTestPremium },
    async () => {
      const token = await prepareDirectus();
      const root = copyFixture("next-minimal");
      // Prefer monorepo submodule in e2e (license/API is optional fallback).
      if (localPremiumItemDir("page-builder")) {
        process.env.DKIT_ALLOW_LOCAL_PREMIUM = "1";
      }

      const init = runDkit(root, [
        "init",
        "--yes",
        "--ui",
        "minimal",
        "--url",
        DIRECTUS_URL,
        "--token",
        token,
      ]);
      assert.equal(init.status, 0, `init failed:\n${init.stdout}\n${init.stderr}`);

      const add = runDkit(root, [
        "add",
        "page-builder",
        "--seed",
        "--force",
        "--yes",
        "--path",
        "/composed",
        "--prefix",
        "pb_",
      ]);
      assert.equal(
        add.status,
        0,
        `add page-builder failed:\n${add.stdout}\n${add.stderr}`,
      );
      assert.ok(exists(root, "lib/dkit/page-builder.ts"));
      const collections = await listCollectionNames(DIRECTUS_URL, DIRECTUS_STATIC_TOKEN);
      assert.ok(
        collections.some((c) => c.includes("builder") || c.startsWith("pb_")),
        `expected page-builder collections, got: ${collections.filter((c) => c.startsWith("pb_")).join(", ")}`,
      );
    },
  );

  it("init + add products --seed writes catalog files and collections", async () => {
    const token = await prepareDirectus();
    const root = copyFixture("next-minimal");

    const init = runDkit(root, [
      "init",
      "--yes",
      "--ui",
      "minimal",
      "--url",
      DIRECTUS_URL,
      "--token",
      token,
    ]);
    assert.equal(
      init.status,
      0,
      `init failed:\n${init.stdout}\n${init.stderr}`,
    );

    const add = runDkit(root, [
      "add",
      "products",
      "--seed",
      "--force",
      "--yes",
      "--path",
      "/shop",
      "--prefix",
      "prd_",
    ]);
    assert.equal(
      add.status,
      0,
      `add products failed:\n${add.stdout}\n${add.stderr}`,
    );

    assert.ok(exists(root, "lib/dkit/products.ts"));
    assert.ok(exists(root, "lib/dkit/products.types.ts"));
    assert.ok(exists(root, "components/dkit/products/list-cards.tsx"));
    assert.ok(exists(root, "app/shop/page.tsx"));

    // Seed + schema apply can bounce the process briefly.
    await waitForDirectus();
    const collections = await listCollectionNames(DIRECTUS_URL, token);
    for (const name of ["prd_products", "prd_product_categories"]) {
      assert.ok(collections.includes(name), `missing collection ${name}`);
    }
    assert.equal(
      await collectionHasItems("prd_products", DIRECTUS_URL, token),
      true,
      "expected seeded products",
    );
  });

  it("init multilocales + add products installs translations lib and collections", async () => {
    const token = await prepareDirectus();
    const root = copyFixture("next-intl-minimal");

    const init = runDkit(root, [
      "init",
      "--yes",
      "--ui",
      "minimal",
      "--multilocale",
      "--locale-adapter",
      "next-intl",
      "--url",
      DIRECTUS_URL,
      "--token",
      token,
    ]);
    assert.equal(
      init.status,
      0,
      `init multilocales failed:\n${init.stdout}\n${init.stderr}`,
    );

    const add = runDkit(root, [
      "add",
      "products",
      "--seed",
      "--force",
      "--yes",
      "--path",
      "/shop",
      "--prefix",
      "prdml_",
    ]);
    assert.equal(
      add.status,
      0,
      `add multilocales products failed:\n${add.stdout}\n${add.stderr}`,
    );

    assert.match(readText(root, "lib/dkit/products.ts"), /@\/lib\/dkit\/i18n/);
    assert.ok(exists(root, "app/[locale]/shop/page.tsx"));

    await waitForDirectus();
    const collections = await listCollectionNames(DIRECTUS_URL, token);
    assert.ok(collections.includes("prdml_products"));
    assert.ok(
      collections.includes("languages") ||
        collections.includes("prdml_products_translations") ||
        collections.some((c) => c.includes("translations")),
      `expected translations-related collections, got: ${collections
        .filter((c) => c.startsWith("prdml_") || c === "languages")
        .join(", ")}`,
    );
  });

  it(
    "adds premium cart (with products peer) when local premium submodule is available",
    { skip: !enabled || !localPremiumItemDir("cart") },
    async () => {
      const token = await prepareDirectus();
      const root = copyFixture("next-minimal");
      process.env.DKIT_ALLOW_LOCAL_PREMIUM = "1";

      const init = runDkit(root, [
        "init",
        "--yes",
        "--ui",
        "minimal",
        "--url",
        DIRECTUS_URL,
        "--token",
        token,
      ]);
      assert.equal(
        init.status,
        0,
        `init failed:\n${init.stdout}\n${init.stderr}`,
      );

      const add = runDkit(root, [
        "add",
        "cart",
        "--seed",
        "--force",
        "--yes",
        "--path",
        "/cart",
        "--prefix",
        "crt_",
      ]);
      assert.equal(
        add.status,
        0,
        `add cart failed:\n${add.stdout}\n${add.stderr}`,
      );

      assert.ok(exists(root, "lib/dkit/cart.ts"));
      assert.ok(exists(root, "lib/dkit/products.ts"));
      assert.ok(exists(root, "components/dkit/cart/page.tsx"));
      assert.ok(exists(root, "app/cart/page.tsx"));

      await waitForDirectus();
      const collections = await listCollectionNames(DIRECTUS_URL, token);
      for (const name of [
        "crt_carts",
        "crt_cart_items",
        "crt_orders",
        "crt_products",
      ]) {
        assert.ok(collections.includes(name), `missing collection ${name}`);
      }
    },
  );

  it(
    "multilocale premium cart installs submission-locale cart + products translations",
    { skip: !enabled || !localPremiumItemDir("cart") },
    async () => {
      const token = await prepareDirectus();
      const root = copyFixture("next-intl-minimal");
      process.env.DKIT_ALLOW_LOCAL_PREMIUM = "1";

      const init = runDkit(root, [
        "init",
        "--yes",
        "--ui",
        "minimal",
        "--multilocale",
        "--locale-adapter",
        "next-intl",
        "--url",
        DIRECTUS_URL,
        "--token",
        token,
      ]);
      assert.equal(
        init.status,
        0,
        `init multilocales failed:\n${init.stdout}\n${init.stderr}`,
      );

      const add = runDkit(root, [
        "add",
        "cart",
        "--seed",
        "--force",
        "--yes",
        "--path",
        "/cart",
        "--prefix",
        "crtml_",
      ]);
      assert.equal(
        add.status,
        0,
        `add multilocales cart failed:\n${add.stdout}\n${add.stderr}`,
      );

      assert.ok(exists(root, "lib/dkit/cart.ts"));
      assert.match(readText(root, "lib/dkit/products.ts"), /@\/lib\/dkit\/i18n/);
      assert.ok(exists(root, "app/[locale]/cart/page.tsx"));

      await waitForDirectus();
      const collections = await listCollectionNames(DIRECTUS_URL, token);
      for (const name of ["crtml_carts", "crtml_cart_items", "crtml_products"]) {
        assert.ok(collections.includes(name), `missing collection ${name}`);
      }
      assert.ok(
        collections.includes("languages") ||
          collections.some((c) => c.includes("translations")),
        `expected translations-related collections for products peer`,
      );
    },
  );
});
