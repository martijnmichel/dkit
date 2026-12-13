import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildLanguagesSeed,
  languageDirection,
  languageDisplayName,
  localesFromLanguageRows,
} from "./ensure-languages.js";

describe("buildLanguagesSeed", () => {
  it("builds one languages row per locale code from config", () => {
    const seed = buildLanguagesSeed(["it", "en", "ar"]);
    assert.deepEqual(seed.items?.languages, [
      {
        code: "it",
        name: languageDisplayName("it"),
        direction: "ltr",
      },
      {
        code: "en",
        name: languageDisplayName("en"),
        direction: "ltr",
      },
      {
        code: "ar",
        name: languageDisplayName("ar"),
        direction: "rtl",
      },
    ]);
  });

  it("does not hardcode en-US / nl-NL", () => {
    const seed = buildLanguagesSeed(["pt-BR"]);
    const codes = (seed.items?.languages ?? []).map(
      (row) => (row as { code: string }).code,
    );
    assert.deepEqual(codes, ["pt-BR"]);
    assert.equal(codes.includes("en-US"), false);
    assert.equal(codes.includes("nl-NL"), false);
  });
});

describe("languageDirection", () => {
  it("marks common RTL bases", () => {
    assert.equal(languageDirection("ar"), "rtl");
    assert.equal(languageDirection("he-IL"), "rtl");
    assert.equal(languageDirection("en-US"), "ltr");
  });
});

describe("localesFromLanguageRows", () => {
  it("extracts unique codes in order", () => {
    assert.deepEqual(
      localesFromLanguageRows([
        { code: "nl" },
        { code: "en" },
        { code: "nl" },
        { code: "  " },
        null,
      ]),
      ["nl", "en"],
    );
  });

  it("returns [] for empty / non-array", () => {
    assert.deepEqual(localesFromLanguageRows([]), []);
    assert.deepEqual(localesFromLanguageRows(null), []);
  });
});
