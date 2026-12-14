import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, it } from "node:test";
import { DkitProjectConfigSchema } from "@dkit/shared";
import {
  projectReferencesCartUi,
  writeSiteShellPeerStubs,
} from "./write-ui-entry.js";

const dirs: string[] = [];

afterEach(() => {
  while (dirs.length) {
    fs.rmSync(dirs.pop()!, { recursive: true, force: true });
  }
});

function tmpProject(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dkit-ui-stubs-"));
  dirs.push(dir);
  fs.mkdirSync(path.join(dir, "components"), { recursive: true });
  return dir;
}

describe("writeSiteShellPeerStubs cart gating", () => {
  it("does not create cart/ for recipes without cart imports", () => {
    const root = tmpProject();
    fs.writeFileSync(
      path.join(root, "components", "site-shell.tsx"),
      `export function SiteShell({ children }: { children: React.ReactNode }) {
  return <div>{children}</div>;
}
`,
      "utf8",
    );
    const config = DkitProjectConfigSchema.parse({
      framework: "next",
      uiAdapter: "shadcn",
    });
    writeSiteShellPeerStubs(root, config);
    assert.equal(
      fs.existsSync(path.join(root, "components", "dkit", "cart")),
      false,
    );
  });

  it("writes cart stubs when site-shell imports CartDrawer", () => {
    const root = tmpProject();
    fs.writeFileSync(
      path.join(root, "components", "site-shell.tsx"),
      `import { CartDrawer } from "@/components/dkit/cart/drawer";
export function SiteShell() {
  return <CartDrawer />;
}
`,
      "utf8",
    );
    assert.equal(projectReferencesCartUi(root), true);
    const config = DkitProjectConfigSchema.parse({
      framework: "next",
      uiAdapter: "shadcn",
    });
    writeSiteShellPeerStubs(root, config);
    assert.ok(
      fs.existsSync(path.join(root, "components", "dkit", "cart", "drawer.tsx")),
    );
  });
});
