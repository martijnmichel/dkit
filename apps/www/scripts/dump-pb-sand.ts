import fs from "node:fs";
import path from "node:path";
import { buildModuleSandpackProjects } from "../lib/sandpack/build-project";
import { sandpackDepsForFiles } from "../lib/sandpack/ui-kit-deps";

const projects = buildModuleSandpackProjects([{ id: "page-renderer" }]);
const v = projects[0]?.variants?.shadcn?.next;
if (!v) throw new Error("no project");
const out = "/tmp/dkit-pb-sand";
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const files: Record<string, string> = {};
for (const [file, content] of Object.entries(v)) {
  const code = typeof content === "string" ? content : content.code;
  files[file] = code;
  const rel = file.replace(/^\//, "");
  const abs = path.join(out, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, code);
}
fs.writeFileSync(
  path.join(out, "index.tsx"),
  `import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
`,
);
const deps = sandpackDepsForFiles(files, { framework: "next", kit: "shadcn" });
fs.writeFileSync(
  path.join(out, "package.json"),
  JSON.stringify(
    {
      name: "dkit-pb-sand",
      private: true,
      type: "module",
      dependencies: {
        react: "^19.0.0",
        "react-dom": "^19.0.0",
        ...deps,
      },
      devDependencies: {
        vite: "^6.0.0",
        "@vitejs/plugin-react": "^4.0.0",
      },
    },
    null,
    2,
  ),
);
const pb = fs.readFileSync(path.join(out, "lib/dkit/page-builder.ts"), "utf8");
const m = pb.match(/const SAMPLE = (.+);/);
const sample = m ? JSON.parse(m[1]!) : null;
console.log("deps", deps);
console.log("slug", sample?.slug, "blocks", sample?.blocks?.length);
console.log(
  "collections",
  sample?.blocks?.map((b: { collection: string }) => b.collection),
);
console.log("--- App ---");
console.log(fs.readFileSync(path.join(out, "App.tsx"), "utf8"));
const block = fs.readFileSync(path.join(out, "components/Block.tsx"), "utf8");
console.log("--- Button rewrites ---");
console.log(block.match(/<Button[\s\S]{0,180}/g)?.slice(0, 4));
