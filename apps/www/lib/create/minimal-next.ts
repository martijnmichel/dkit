import fs from "node:fs";
import path from "node:path";

/**
 * @deprecated Hosted `/create` uses `@dkit/install` `installRecipeProject` instead.
 * Kept only for emergency/local experiments — do not wire into jobs.ts.
 */
export function writeMinimalNextApp(
  outDir: string,
  opts: {
    projectName: string;
    recipeId: string;
    themeStyle: string;
    cmsUrl: string;
  },
): void {
  fs.mkdirSync(path.join(outDir, "app"), { recursive: true });

  // Pin patched Next — Railway Railpack refuses known critical CVEs (e.g. 15.1.0).
  fs.writeFileSync(
    path.join(outDir, "package.json"),
    JSON.stringify(
      {
        name: opts.projectName,
        private: true,
        scripts: {
          dev: "next dev",
          build: "next build",
          start: "next start",
        },
        dependencies: {
          next: "15.5.9",
          react: "19.0.0",
          "react-dom": "19.0.0",
        },
        devDependencies: {
          "@types/node": "^22.10.2",
          "@types/react": "^19.0.2",
          "@types/react-dom": "^19.0.2",
          typescript: "^5.7.2",
        },
        engines: { node: ">=20" },
      },
      null,
      2,
    ),
  );

  fs.writeFileSync(
    path.join(outDir, "next.config.mjs"),
    `/** @type {import('next').NextConfig} */
const nextConfig = { trailingSlash: true };
export default nextConfig;
`,
  );

  fs.writeFileSync(
    path.join(outDir, "tsconfig.json"),
    JSON.stringify(
      {
        compilerOptions: {
          target: "ES2017",
          lib: ["dom", "dom.iterable", "esnext"],
          allowJs: true,
          skipLibCheck: true,
          strict: true,
          noEmit: true,
          esModuleInterop: true,
          module: "esnext",
          moduleResolution: "bundler",
          resolveJsonModule: true,
          isolatedModules: true,
          jsx: "preserve",
          incremental: true,
          plugins: [{ name: "next" }],
          paths: { "@/*": ["./*"] },
        },
        include: ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
        exclude: ["node_modules"],
      },
      null,
      2,
    ),
  );

  fs.writeFileSync(
    path.join(outDir, "app/layout.tsx"),
    `import type { ReactNode } from "react";

export const metadata = {
  title: ${JSON.stringify(opts.projectName)},
  description: ${JSON.stringify(`dkit ${opts.recipeId} — finish with npx @kurbo/dkit create`)},
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0 }}>
        {children}
      </body>
    </html>
  );
}
`,
  );

  fs.writeFileSync(
    path.join(outDir, "app/page.tsx"),
    `const cms = process.env.NEXT_PUBLIC_DIRECTUS_URL || process.env.DIRECTUS_URL || "";

export default function Home() {
  return (
    <main style={{ padding: "3rem 1.5rem", maxWidth: 640, margin: "0 auto" }}>
      <p style={{ letterSpacing: "0.12em", textTransform: "uppercase", fontSize: 12, opacity: 0.6 }}>
        dkit
      </p>
      <h1 style={{ fontSize: "2rem", margin: "0.5rem 0" }}>${opts.projectName}</h1>
      <p style={{ lineHeight: 1.6, opacity: 0.8 }}>
        Recipe <strong>${opts.recipeId}</strong> · theme <code>${opts.themeStyle}</code>.
        Directus is live; pull the code zip and run{" "}
        <code>npx @kurbo/dkit create ${opts.recipeId} . --yes</code> to install modules and UI.
      </p>
      {cms ? (
        <p style={{ marginTop: "1.5rem" }}>
          <a href={cms} style={{ color: "inherit" }}>
            Open Directus →
          </a>
        </p>
      ) : null}
    </main>
  );
}
`,
  );

  fs.writeFileSync(
    path.join(outDir, ".gitignore"),
    `node_modules
.next
.env*.local
`,
  );
}
