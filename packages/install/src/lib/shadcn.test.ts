import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, it } from "node:test";
import { DkitProjectConfigSchema } from "@dkit/shared";
import {
  ensureShadcnComponents,
  ensureShadcnInitialized,
  isKnownShadcnPreset,
  resolveShadcnPreset,
} from "./shadcn.js";
import { readProjectConfig, writeProjectConfig } from "./write-files.js";

const tmpRoots: string[] = [];

function tmpDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dkit-shadcn-"));
  tmpRoots.push(dir);
  return dir;
}

afterEach(() => {
  while (tmpRoots.length) {
    const dir = tmpRoots.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

/** Local `shadcn` bin that records argv and stubs init/add artifacts. */
function installFakeShadcnBin(projectRoot: string): string {
  const binDir = path.join(projectRoot, "node_modules", ".bin");
  fs.mkdirSync(binDir, { recursive: true });
  const bin = path.join(binDir, "shadcn");
  const script = `#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
const logFile = path.join(process.cwd(), ".shadcn-invocations.json");
const prev = fs.existsSync(logFile)
  ? JSON.parse(fs.readFileSync(logFile, "utf8"))
  : [];
const args = process.argv.slice(2);
prev.push(args);
fs.writeFileSync(logFile, JSON.stringify(prev));
if (args[0] === "init") {
  fs.writeFileSync(
    path.join(process.cwd(), "components.json"),
    JSON.stringify({ style: "base-nova", aliases: { ui: "@/components/ui" } }),
  );
  fs.mkdirSync(path.join(process.cwd(), "components", "ui"), { recursive: true });
}
if (args[0] === "add") {
  const comps = args.slice(1).filter((a) => !a.startsWith("-"));
  const dir = path.join(process.cwd(), "components", "ui");
  fs.mkdirSync(dir, { recursive: true });
  for (const c of comps) {
    fs.writeFileSync(path.join(dir, c + ".tsx"), "export function X(){return null}\\n");
  }
}
`;
  fs.writeFileSync(bin, script, { mode: 0o755 });
  return bin;
}

function readInvocations(projectRoot: string): string[][] {
  const file = path.join(projectRoot, ".shadcn-invocations.json");
  if (!fs.existsSync(file)) return [];
  return JSON.parse(fs.readFileSync(file, "utf8")) as string[][];
}

describe("resolveShadcnPreset (create / init)", () => {
  it("prefers --shadcn-preset flag (named, opaque, or URL)", () => {
    assert.deepEqual(resolveShadcnPreset({ flag: "lyra", yes: true }), {
      mode: "preset",
      preset: "lyra",
    });
    assert.deepEqual(
      resolveShadcnPreset({ flag: "b6RdclydJx", yes: true }),
      { mode: "preset", preset: "b6RdclydJx" },
    );
    assert.deepEqual(
      resolveShadcnPreset({
        flag: "https://ui.shadcn.com/init?style=nova",
        yes: false,
      }),
      {
        mode: "preset",
        preset: "https://ui.shadcn.com/init?style=nova",
      },
    );
  });

  it("--yes without flag → defaults", () => {
    assert.deepEqual(resolveShadcnPreset({ yes: true }), {
      mode: "defaults",
    });
    assert.deepEqual(resolveShadcnPreset({ flag: "", yes: true }), {
      mode: "defaults",
    });
  });

  it("interactive without flag → interactive shadcn init", () => {
    assert.deepEqual(resolveShadcnPreset({}), { mode: "interactive" });
    assert.deepEqual(resolveShadcnPreset({ yes: false }), {
      mode: "interactive",
    });
  });
});

describe("isKnownShadcnPreset", () => {
  it("recognizes named styles only", () => {
    assert.equal(isKnownShadcnPreset("nova"), true);
    assert.equal(isKnownShadcnPreset("b6RdclydJx"), false);
    assert.equal(isKnownShadcnPreset(""), false);
  });
});

describe("dkit.json shadcnPreset persistence", () => {
  it("round-trips named and opaque presets (create/init write path)", () => {
    const dir = tmpDir();
    for (const preset of ["nova", "b6RdclydJx"] as const) {
      const parsed = DkitProjectConfigSchema.parse({
        framework: "next",
        uiAdapter: "shadcn",
        shadcnPreset: preset,
      });
      writeProjectConfig(dir, parsed);
      const read = readProjectConfig(dir);
      assert.equal(read?.shadcnPreset, preset);
    }
  });
});

describe("ensureShadcnComponents --preset", () => {
  it("runs init --preset <named> then add when components.json missing", () => {
    const dir = tmpDir();
    installFakeShadcnBin(dir);
    const logs: string[] = [];
    const res = ensureShadcnComponents(dir, "next", ["button"], (m) => logs.push(m), {
      preset: "lyra",
    });
    assert.equal(res.ok, true, res.error);
    const inv = readInvocations(dir);
    assert.equal(inv.length, 2);
    assert.deepEqual(inv[0], [
      "init",
      "--preset",
      "lyra",
      "--force",
      "--yes",
      "--silent",
    ]);
    assert.ok(inv[1]!.includes("add") && inv[1]!.includes("button"));
    assert.ok(inv[1]!.includes("--silent"));
    assert.ok(fs.existsSync(path.join(dir, "components", "ui", "button.tsx")));
    assert.ok(logs.some((l) => l.includes("init --preset lyra")));
  });

  it("passes opaque create codes through unchanged", () => {
    const dir = tmpDir();
    installFakeShadcnBin(dir);
    const code = "b6RdclydJx";
    const res = ensureShadcnComponents(dir, "next", ["button"], () => {}, {
      preset: code,
    });
    assert.equal(res.ok, true, res.error);
    const inv = readInvocations(dir);
    assert.deepEqual(inv[0], [
      "init",
      "--preset",
      code,
      "--force",
      "--yes",
      "--silent",
    ]);
  });

  it("passes init URLs through unchanged", () => {
    const dir = tmpDir();
    installFakeShadcnBin(dir);
    const url =
      "https://ui.shadcn.com/init?style=nova&baseColor=neutral&theme=teal";
    const res = ensureShadcnComponents(dir, "next", ["button"], () => {}, {
      preset: url,
    });
    assert.equal(res.ok, true, res.error);
    const inv = readInvocations(dir);
    assert.deepEqual(inv[0], [
      "init",
      "--preset",
      url,
      "--force",
      "--yes",
      "--silent",
    ]);
  });

  it("uses init --defaults when no preset", () => {
    const dir = tmpDir();
    installFakeShadcnBin(dir);
    const res = ensureShadcnComponents(dir, "next", ["button"], () => {});
    assert.equal(res.ok, true, res.error);
    const inv = readInvocations(dir);
    assert.deepEqual(inv[0], ["init", "--defaults", "--force", "--silent"]);
  });

  it("runs bare init when initMode=interactive (no --silent)", () => {
    const dir = tmpDir();
    installFakeShadcnBin(dir);
    const res = ensureShadcnComponents(dir, "next", ["button"], () => {}, {
      initMode: "interactive",
    });
    assert.equal(res.ok, true, res.error);
    const inv = readInvocations(dir);
    assert.deepEqual(inv[0], ["init"]);
  });

  it("skips init when components.json already exists", () => {
    const dir = tmpDir();
    installFakeShadcnBin(dir);
    fs.writeFileSync(
      path.join(dir, "components.json"),
      JSON.stringify({ style: "base-nova" }),
    );
    fs.mkdirSync(path.join(dir, "components", "ui"), { recursive: true });
    const res = ensureShadcnComponents(dir, "next", ["button"], () => {}, {
      preset: "rhea",
    });
    assert.equal(res.ok, true, res.error);
    const inv = readInvocations(dir);
    assert.equal(inv.length, 1);
    assert.ok(inv[0]!.includes("add"));
    assert.ok(!inv[0]!.includes("init"));
  });

  it("no-ops when needed list is empty", () => {
    const dir = tmpDir();
    installFakeShadcnBin(dir);
    const res = ensureShadcnComponents(dir, "next", [], () => {}, {
      preset: "nova",
    });
    assert.equal(res.ok, true);
    assert.deepEqual(readInvocations(dir), []);
  });
});

describe("ensureShadcnInitialized", () => {
  it("runs init even when no components are needed", () => {
    const dir = tmpDir();
    installFakeShadcnBin(dir);
    const res = ensureShadcnInitialized(dir, "next", () => {}, {
      preset: "lyra",
      initMode: "preset",
    });
    assert.equal(res.ok, true, res.error);
    assert.deepEqual(readInvocations(dir), [
      ["init", "--preset", "lyra", "--force", "--yes", "--silent"],
    ]);
  });

  it("skips when components.json already exists", () => {
    const dir = tmpDir();
    installFakeShadcnBin(dir);
    fs.writeFileSync(
      path.join(dir, "components.json"),
      JSON.stringify({ style: "base-nova" }),
    );
    const res = ensureShadcnInitialized(dir, "next", () => {}, {
      initMode: "defaults",
    });
    assert.equal(res.ok, true);
    assert.equal(res.skipped, true);
    assert.deepEqual(readInvocations(dir), []);
  });
});
