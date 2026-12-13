import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sanitizeCreateProgressMessage } from "./progress-sanitize";

describe("sanitizeCreateProgressMessage", () => {
  it("redacts macOS / Volumes absolute paths to basename", () => {
    const out = sanitizeCreateProgressMessage(
      "Writing /Volumes/Samsung990PRO/Projects/dkit/apps/www/.data/create-jobs/cj_x/project/app/page.tsx",
    );
    assert.equal(out, "Writing page.tsx");
    assert.doesNotMatch(out, /Volumes|create-jobs|Samsung/);
  });

  it("keeps Railway / public URLs", () => {
    const msg = "Frontend deployed at https://web-production-abc.up.railway.app";
    assert.equal(sanitizeCreateProgressMessage(msg), msg);
  });

  it("redacts create-jobs segments", () => {
    assert.equal(
      sanitizeCreateProgressMessage("see create-jobs/cj_abc/workdir/tmp"),
      "see project",
    );
  });
});
