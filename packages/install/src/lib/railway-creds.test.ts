import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  generateRailwayAdminCreds,
  slugifyName,
} from "./railway-creds.js";

describe("railway-creds", () => {
  it("slugifies project names", () => {
    assert.equal(slugifyName("My Blog!!"), "my-blog");
  });

  it("derives email/password from project + folder, random static token", () => {
    const a = generateRailwayAdminCreds({
      projectName: "railway-test",
      folderName: "railway-test",
    });
    assert.equal(a.adminEmail, "admin@railway-test.example.com");
    assert.equal(a.adminPassword, "railway-test-admin");
    assert.ok(a.staticToken.length >= 32);

    const b = generateRailwayAdminCreds({
      projectName: "Acme CMS",
      folderName: "my-site",
    });
    assert.equal(b.adminEmail, "admin@acme-cms.example.com");
    assert.equal(b.adminPassword, "acme-cms-my-site");
    assert.notEqual(a.staticToken, b.staticToken);
  });
});
