import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  matchPreviewPath,
  normalizePreviewPath,
  pageFileToRoute,
} from "./match-route";

describe("preview route matching", () => {
  it("maps page files to patterns", () => {
    assert.deepEqual(pageFileToRoute("page.tsx"), {
      pattern: "/",
      importPath: "page",
    });
    assert.deepEqual(pageFileToRoute("blog/page.tsx"), {
      pattern: "/blog",
      importPath: "blog/page",
    });
    assert.deepEqual(pageFileToRoute("blog/[slug]/page.tsx"), {
      pattern: "/blog/:slug",
      importPath: "blog/[slug]/page",
    });
  });

  it("matches exact and dynamic paths", () => {
    const routes = [
      pageFileToRoute("page.tsx")!,
      pageFileToRoute("blog/page.tsx")!,
      pageFileToRoute("blog/[slug]/page.tsx")!,
    ];
    assert.deepEqual(matchPreviewPath("/", routes), {
      importPath: "page",
      params: {},
    });
    assert.deepEqual(matchPreviewPath("/blog", routes), {
      importPath: "blog/page",
      params: {},
    });
    assert.deepEqual(matchPreviewPath("/blog/hello-world", routes), {
      importPath: "blog/[slug]/page",
      params: { slug: "hello-world" },
    });
    assert.equal(matchPreviewPath("/nope", routes), null);
  });

  it("normalizes URLs to pathname", () => {
    assert.equal(normalizePreviewPath("/blog/?x=1"), "/blog");
    assert.equal(
      normalizePreviewPath("https://blog.preview.dkit.run/contact"),
      "/contact",
    );
  });
});
