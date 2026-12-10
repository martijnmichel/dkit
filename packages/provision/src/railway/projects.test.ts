import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  nextAvailableRailwayProjectName,
  railwayProjectNameTaken,
  sanitizeRailwayProjectName,
} from "./projects.js";

describe("railway project names", () => {
  it("sanitizes names", () => {
    assert.equal(sanitizeRailwayProjectName("My Blog!!"), "my-blog");
  });

  it("keeps a free name", () => {
    assert.equal(
      nextAvailableRailwayProjectName("blog", new Set(["other"])),
      "blog",
    );
  });

  it("suffixes -1 -2 when taken", () => {
    const taken = new Set(["railway-test", "railway-test-1"]);
    assert.equal(
      nextAvailableRailwayProjectName("railway-test", taken),
      "railway-test-2",
    );
    assert.ok(railwayProjectNameTaken("railway-test", taken));
    assert.ok(!railwayProjectNameTaken("railway-test-2", taken));
  });
});
