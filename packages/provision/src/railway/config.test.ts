import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  findDirectusServiceId,
  patchDirectusTemplateConfig,
} from "./config.js";

describe("patchDirectusTemplateConfig", () => {
  it("sets admin vars on the Directus service", () => {
    const patched = patchDirectusTemplateConfig(
      {
        services: {
          "svc-db": { name: "PostGIS", variables: {} },
          "svc-cms": {
            name: "Directus",
            variables: {
              ADMIN_EMAIL: { value: "" },
              PORT: { value: "8055" },
            },
          },
        },
      },
      {
        adminEmail: "admin@example.com",
        adminPassword: "secret-pass",
        secret: "app-secret",
      },
    );

    const vars = patched.services?.["svc-cms"]?.variables ?? {};
    assert.equal(
      typeof vars.ADMIN_EMAIL === "object" && vars.ADMIN_EMAIL.value,
      "admin@example.com",
    );
    assert.equal(
      typeof vars.ADMIN_PASSWORD === "object" && vars.ADMIN_PASSWORD.value,
      "secret-pass",
    );
    assert.equal(
      typeof vars.SECRET === "object" && vars.SECRET.value,
      "app-secret",
    );
    assert.equal(
      typeof vars.PORT === "object" && vars.PORT.value,
      "8055",
    );
  });

  it("finds Directus by ADMIN_EMAIL when name is missing", () => {
    const patched = patchDirectusTemplateConfig(
      {
        services: {
          a: { variables: { FOO: { value: "1" } } },
          b: { variables: { ADMIN_EMAIL: { value: "" } } },
        },
      },
      {
        adminEmail: "a@b.c",
        adminPassword: "x",
        secret: "y",
      },
    );
    assert.ok(patched.services?.b?.variables?.ADMIN_PASSWORD);
  });
});

describe("findDirectusServiceId", () => {
  it("prefers a service named Directus", () => {
    assert.equal(
      findDirectusServiceId([
        { id: "1", name: "Redis" },
        { id: "2", name: "Directus" },
      ]),
      "2",
    );
  });
});
