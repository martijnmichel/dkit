import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  parseLocalesList,
  resolveProjectLocales,
} from "./project-config.js";

describe("resolveProjectLocales", () => {
  it("falls back to [defaultLocale] when locales is missing", () => {
    assert.deepEqual(resolveProjectLocales({ defaultLocale: "it" }), ["it"]);
  });

  it("puts defaultLocale first and dedupes", () => {
    assert.deepEqual(
      resolveProjectLocales({
        defaultLocale: "nl",
        locales: ["en", "nl", "de", "en"],
      }),
      ["nl", "en", "de"],
    );
  });

  it("trims empty entries", () => {
    assert.deepEqual(
      resolveProjectLocales({
        defaultLocale: "  en-US  ",
        locales: ["", " nl-NL ", "en-US"],
      }),
      ["en-US", "nl-NL"],
    );
  });
});

describe("parseLocalesList", () => {
  it("splits on commas, semicolons, and whitespace", () => {
    assert.deepEqual(parseLocalesList("en, nl; de  fr"), [
      "en",
      "nl",
      "de",
      "fr",
    ]);
  });

  it("returns [] for empty input", () => {
    assert.deepEqual(parseLocalesList(""), []);
    assert.deepEqual(parseLocalesList(null), []);
    assert.deepEqual(parseLocalesList(undefined), []);
  });
});
