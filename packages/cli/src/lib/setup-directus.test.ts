import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, it } from "node:test";
import { setupDirectus } from "./setup-directus.js";
import { DIRECTUS_COMPOSE_REL } from "./write-directus-compose.js";

describe("setupDirectus local", () => {
  let tmp: string | undefined;

  afterEach(() => {
    if (tmp && fs.existsSync(tmp)) {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("writes compose.yaml under docker/directus", async () => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dkit-setup-"));
    const result = await setupDirectus({ projectRoot: tmp, mode: "local" });
    assert.equal(result.mode, "local");
    assert.ok(fs.existsSync(path.join(tmp, DIRECTUS_COMPOSE_REL)));
    if (result.mode === "local") {
      assert.match(result.instructions, /docker compose/);
    }
  });
});
