import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import {
  coerceSemVer,
  isAtLeast,
  isNextAtLeast,
  readDepVersion,
} from "./dep-version.js";

function tmpDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "dkit-depver-"));
}

describe("coerceSemVer", () => {
  it("parses plain and ranged versions", () => {
    assert.deepEqual(coerceSemVer("16.3.0"), {
      major: 16,
      minor: 3,
      patch: 0,
    });
    assert.deepEqual(coerceSemVer("^15.1.0"), {
      major: 15,
      minor: 1,
      patch: 0,
    });
    assert.deepEqual(coerceSemVer("~16.3.1"), {
      major: 16,
      minor: 3,
      patch: 1,
    });
    assert.deepEqual(coerceSemVer(">=16.3.0"), {
      major: 16,
      minor: 3,
      patch: 0,
    });
  });

  it("returns null for empty or unparseable", () => {
    assert.equal(coerceSemVer(null), null);
    assert.equal(coerceSemVer(""), null);
    assert.equal(coerceSemVer("latest"), null);
  });
});

describe("isAtLeast", () => {
  it("compares major.minor.patch", () => {
    assert.equal(isAtLeast({ major: 16, minor: 3, patch: 0 }, 16, 3), true);
    assert.equal(isAtLeast({ major: 16, minor: 2, patch: 9 }, 16, 3), false);
    assert.equal(isAtLeast({ major: 17, minor: 0, patch: 0 }, 16, 3), true);
    assert.equal(isAtLeast({ major: 15, minor: 9, patch: 0 }, 16, 3), false);
    assert.equal(isAtLeast(null, 16, 3), false);
  });
});

describe("isNextAtLeast", () => {
  it("reads next from package.json", () => {
    const dir = tmpDir();
    fs.writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({ dependencies: { next: "^16.3.1" } }),
    );
    assert.equal(isNextAtLeast(dir, 16, 3), true);
    assert.equal(isNextAtLeast(dir, 17, 0), false);
  });

  it("is false when next missing", () => {
    const dir = tmpDir();
    fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({}));
    assert.equal(isNextAtLeast(dir, 16, 3), false);
  });

  it("reads from devDependencies", () => {
    const dir = tmpDir();
    fs.writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({ devDependencies: { next: "15.5.0" } }),
    );
    assert.equal(readDepVersion(dir, "next"), "15.5.0");
    assert.equal(isNextAtLeast(dir, 16, 3), false);
  });
});
