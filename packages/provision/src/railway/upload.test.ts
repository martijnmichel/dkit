import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseServiceIdFromLogsUrl } from "./upload.js";

describe("parseServiceIdFromLogsUrl", () => {
  it("reads service query param", () => {
    assert.equal(
      parseServiceIdFromLogsUrl(
        "https://railway.com/project/abc/service?service=svc-123",
      ),
      "svc-123",
    );
  });

  it("reads /service/ path", () => {
    assert.equal(
      parseServiceIdFromLogsUrl(
        "https://railway.com/project/abc/service/svc-xyz?id=1",
      ),
      "svc-xyz",
    );
  });
});
