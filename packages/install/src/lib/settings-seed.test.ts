import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeSettingsSeedItems } from "./settings-seed.js";

describe("normalizeSettingsSeedItems", () => {
  it("wraps flat recipe settings into translations for multilocales", () => {
    const out = normalizeSettingsSeedItems(
      {
        site_settings: [
          {
            id: "1",
            site_name: "Northline",
            tagline: "Ship faster",
            contact_email: "hi@example.com",
          },
        ],
      },
      { multilocale: true, defaultLocale: "en-US" },
    );
    assert.deepEqual(out.site_settings?.[0], {
      id: "1",
      contact_email: "hi@example.com",
      translations: [
        {
          languages_code: "en-US",
          site_name: "Northline",
          tagline: "Ship faster",
        },
      ],
    });
  });

  it("keeps existing translations and strips flat fields", () => {
    const translations = [
      { languages_code: "nl-NL", site_name: "Noordlijn", tagline: "x" },
    ];
    const out = normalizeSettingsSeedItems(
      {
        site_settings: [
          {
            id: "1",
            site_name: "ignored",
            translations,
          },
        ],
      },
      { multilocale: true, defaultLocale: "nl-NL" },
    );
    assert.equal(out.site_settings?.[0]?.translations, translations);
    assert.equal(out.site_settings?.[0]?.site_name, undefined);
  });

  it("flattens translations when multilocales is off", () => {
    const out = normalizeSettingsSeedItems(
      {
        site_settings: [
          {
            id: "1",
            translations: [
              {
                languages_code: "en-US",
                site_name: "Northline",
                tagline: "Ship",
              },
            ],
          },
        ],
      },
      { multilocale: false, defaultLocale: "en-US" },
    );
    assert.deepEqual(out.site_settings?.[0], {
      id: "1",
      site_name: "Northline",
      tagline: "Ship",
    });
  });
});
