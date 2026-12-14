import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, it } from "node:test";
import {
  CREATE_BOOTSTRAP_FILES,
  ensurePnpmEslintPeerRules,
  isCreateBootstrapOnlyDir,
} from "./scaffold.js";

const dirs: string[] = [];

afterEach(() => {
  while (dirs.length) {
    fs.rmSync(dirs.pop()!, { recursive: true, force: true });
  }
});

describe("isCreateBootstrapOnlyDir", () => {
  it("allows empty and bootstrap-only listings", () => {
    assert.equal(isCreateBootstrapOnlyDir([]), true);
    assert.equal(isCreateBootstrapOnlyDir([".env.local"]), true);
    assert.equal(
      isCreateBootstrapOnlyDir([".env", ".env.local", "dkit.json"]),
      true,
    );
  });

  it("rejects real project files", () => {
    assert.equal(isCreateBootstrapOnlyDir(["package.json"]), false);
    assert.equal(
      isCreateBootstrapOnlyDir([".env.local", "src"]),
      false,
    );
  });

  it("lists known bootstrap names", () => {
    assert.deepEqual([...CREATE_BOOTSTRAP_FILES], [
      ".env",
      ".env.local",
      "dkit.json",
    ]);
  });
});

describe("ensurePnpmEslintPeerRules", () => {
  it("writes allowedVersions for eslint-config-next peer lag", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dkit-eslint-"));
    dirs.push(dir);
    fs.writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({ name: "app", private: true }, null, 2),
      "utf8",
    );
    assert.equal(ensurePnpmEslintPeerRules(dir), true);
    const pkg = JSON.parse(
      fs.readFileSync(path.join(dir, "package.json"), "utf8"),
    ) as {
      pnpm?: {
        peerDependencyRules?: { allowedVersions?: Record<string, string> };
      };
    };
    assert.equal(
      pkg.pnpm?.peerDependencyRules?.allowedVersions?.[
        "eslint-plugin-import>eslint"
      ],
      "10",
    );
    assert.equal(ensurePnpmEslintPeerRules(dir), false);
  });
});
