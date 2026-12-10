import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isRailwayApplicationNotFound,
  looksLikeDirectusJson,
} from "./healthy.js";

describe("healthy helpers", () => {
  it("detects Railway application-not-found edge responses", () => {
    assert.equal(
      isRailwayApplicationNotFound(
        JSON.stringify({
          status: "error",
          code: 404,
          message: "Application not found",
          request_id: "abc",
        }),
      ),
      true,
    );
    assert.equal(isRailwayApplicationNotFound('{"data":{}}'), false);
  });

  it("detects Directus JSON envelopes", () => {
    assert.equal(looksLikeDirectusJson('{"errors":[{"message":"Invalid"}]}'), true);
    assert.equal(looksLikeDirectusJson('{"data":{"access_token":"x"}}'), true);
    assert.equal(
      looksLikeDirectusJson(
        '{"status":"error","code":404,"message":"Application not found"}',
      ),
      false,
    );
  });
});
