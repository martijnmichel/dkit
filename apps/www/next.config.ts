import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Node server (API routes for premium registry + Stripe). Not a static export.
  images: { unoptimized: true },
  // Keep docs URLs with trailing slashes, but do not 308 /api/* (CLI Bearer auth
  // is dropped on redirects).
  trailingSlash: true,
  skipTrailingSlashRedirect: true,
  transpilePackages: [
    "@codesandbox/sandpack-react",
    "@dkit/provision",
    "@dkit/install",
  ],
};

export default nextConfig;
