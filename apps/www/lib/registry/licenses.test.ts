import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { upsertLicenseFromCheckout } from "./licenses";

describe("upsertLicenseFromCheckout", () => {
  let dir: string;
  let prevCms: string | undefined;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "dkit-licenses-"));
    process.env.LICENSE_STORE = path.join(dir, "licenses.json");
    prevCms = process.env.KURBO_ADMIN_APP_TOKEN;
    delete process.env.KURBO_ADMIN_APP_TOKEN;
  });

  afterEach(() => {
    delete process.env.LICENSE_STORE;
    if (prevCms === undefined) delete process.env.KURBO_ADMIN_APP_TOKEN;
    else process.env.KURBO_ADMIN_APP_TOKEN = prevCms;
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("reuses the same lifetime key when the same email buys again", async () => {
    const first = await upsertLicenseFromCheckout({
      email: "Dev@Example.com",
      products: ["page-builder"],
      stripeSessionId: "cs_1",
      stripeCustomerId: "cus_1",
    });
    assert.equal(first.created, true);

    const second = await upsertLicenseFromCheckout({
      email: "dev@example.com",
      products: ["ui-pro"],
      stripeSessionId: "cs_2",
      stripeCustomerId: "cus_1",
    });
    assert.equal(second.created, false);
    assert.equal(second.license.key, first.license.key);
    assert.deepEqual(second.license.products.sort(), [
      "page-builder",
      "ui-pro",
    ]);
  });

  it("is idempotent for the same checkout session", async () => {
    const first = await upsertLicenseFromCheckout({
      email: "a@b.co",
      products: ["page-builder"],
      stripeSessionId: "cs_same",
      stripeCustomerId: "cus_x",
    });
    const again = await upsertLicenseFromCheckout({
      email: "a@b.co",
      products: ["page-builder"],
      stripeSessionId: "cs_same",
      stripeCustomerId: "cus_x",
    });
    assert.equal(again.license.key, first.license.key);
    assert.equal(again.created, false);
    assert.deepEqual(again.license.products, ["page-builder"]);
  });

  it("merges by email when stripe customer id is missing on the second buy", async () => {
    const first = await upsertLicenseFromCheckout({
      email: "same@kurbo.dev",
      products: ["page-builder"],
      stripeSessionId: "cs_a",
      stripeCustomerId: null,
    });
    const second = await upsertLicenseFromCheckout({
      email: "same@kurbo.dev",
      products: ["ui-pro"],
      stripeSessionId: "cs_b",
      stripeCustomerId: "cus_later",
    });
    assert.equal(second.license.key, first.license.key);
    assert.equal(second.created, false);
    assert.equal(second.license.stripeCustomerId, "cus_later");
    assert.deepEqual(second.license.products.sort(), [
      "page-builder",
      "ui-pro",
    ]);
  });
});
