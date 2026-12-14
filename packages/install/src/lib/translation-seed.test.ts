import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import {
  normalizeTranslationSeedItems,
  translatedFieldsFromSnapshot,
} from "./translation-seed.js";

const registryModules = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../registry/modules",
);

describe("translatedFieldsFromSnapshot", () => {
  it("reads services translation fields from dkit.rest snapshot", () => {
    const snap = JSON.parse(
      fs.readFileSync(
        path.join(registryModules, "services/schema/snapshot.multilocale.json"),
        "utf8",
      ),
    );
    assert.deepEqual(translatedFieldsFromSnapshot(snap).services?.sort(), [
      "body",
      "price_label",
      "slug",
      "summary",
      "title",
    ]);
  });

  it("reads settings site_name/tagline", () => {
    const snap = JSON.parse(
      fs.readFileSync(
        path.join(registryModules, "settings/schema/snapshot.multilocale.json"),
        "utf8",
      ),
    );
    assert.deepEqual(translatedFieldsFromSnapshot(snap).site_settings?.sort(), [
      "site_name",
      "tagline",
    ]);
  });
});

describe("normalizeTranslationSeedItems", () => {
  const fieldsByCollection = {
    services: ["title", "slug", "summary", "body", "price_label"],
    site_settings: ["site_name", "tagline"],
  };

  it("wraps flat recipe rows into translations for multilocales", () => {
    const out = normalizeTranslationSeedItems(
      {
        services: [
          {
            id: "1",
            status: "published",
            title: "Advisory",
            slug: "advisory",
            summary: "Help",
          },
        ],
        site_settings: [
          {
            id: "s1",
            site_name: "Northline",
            tagline: "Ship",
            contact_email: "hi@example.com",
          },
        ],
      },
      {
        fieldsByCollection,
        multilocale: true,
        defaultLocale: "en-US",
      },
    );
    assert.deepEqual(out.services[0], {
      id: "1",
      status: "published",
      translations: [
        {
          languages_code: "en-US",
          title: "Advisory",
          slug: "advisory",
          summary: "Help",
        },
      ],
    });
    assert.deepEqual(out.site_settings[0], {
      id: "s1",
      contact_email: "hi@example.com",
      translations: [
        {
          languages_code: "en-US",
          site_name: "Northline",
          tagline: "Ship",
        },
      ],
    });
  });

  it("is a no-op when translations already present", () => {
    const translations = [
      { languages_code: "nl-NL", title: "Advies", slug: "advies" },
    ];
    const out = normalizeTranslationSeedItems(
      {
        services: [
          {
            id: "1",
            title: "ignored",
            translations,
          },
        ],
      },
      {
        fieldsByCollection,
        multilocale: true,
        defaultLocale: "nl-NL",
      },
    );
    assert.equal(out.services[0]!.translations, translations);
    assert.equal(out.services[0]!.title, undefined);
  });
});
