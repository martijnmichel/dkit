import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseDirectusSchema } from "./parse-directus-schema.js";

describe("parseDirectusSchema", () => {
  it("parses regular collections and singletons", () => {
    const fields = parseDirectusSchema(`
export type BlogPostRow = { id: string };
export type SiteSettings = { id: string };

/** Logical collections → SDK schema shapes. */
export type DirectusSchema = {
  posts: BlogPostRow[];
  site_settings: SiteSettings;
};
`);
    assert.deepEqual(fields, [
      { logical: "posts", typeName: "BlogPostRow", singleton: false },
      { logical: "site_settings", typeName: "SiteSettings", singleton: true },
    ]);
  });

  it("ignores comments and skips duplicate keys", () => {
    const fields = parseDirectusSchema(`
export type DirectusSchema = {
  // folder keys omitted
  posts: BlogPostRow[];
  /* posts: BlogPost[]; */
  posts: BlogPostRow[];
};
`);
    assert.deepEqual(fields, [
      { logical: "posts", typeName: "BlogPostRow", singleton: false },
    ]);
  });

  it("returns [] when DirectusSchema is absent", () => {
    assert.deepEqual(parseDirectusSchema("export type Foo = { id: string };"), []);
  });
});
