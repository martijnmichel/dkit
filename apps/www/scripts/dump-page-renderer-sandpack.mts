import fs from "node:fs";
import path from "node:path";
import { buildModuleSandpackProjects } from "../lib/sandpack/build-project.ts";

const projects = buildModuleSandpackProjects([
  {
    id: "page-renderer",
    type: "dkit:block",
    title: "Page renderer",
    description: "",
    version: "0.2.0",
    path: "blocks/page-renderer",
    registryDependencies: ["page-builder"],
    slot: "renderer",
    route: { kind: "slug" },
  },
]);

const f = projects[0]!.variants.shadcn.next as Record<string, string>;
const root = "/tmp/dkit-sand-test/src";

for (const [p, src] of Object.entries(f)) {
  if (p === "/index.html" || p === "/vite.config.ts") continue;
  const dest = path.join(root, p.replace(/^\//, ""));
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, src);
}

if (!f["/index.tsx"]) {
  fs.writeFileSync(
    path.join(root, "index.tsx"),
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
}

fs.writeFileSync(
  "/tmp/dkit-sand-test/index.html",
  `<!doctype html>
<html>
  <head><meta charset="UTF-8" /><title>page-renderer</title></head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/index.tsx"></script>
  </body>
</html>
`,
);

fs.writeFileSync(
  "/tmp/dkit-sand-test/vite.config.ts",
  `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
});
`,
);

console.log("wrote", Object.keys(f).length, "files to", root);
