import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Node server (API routes for premium registry + Stripe). Not a static export.
  images: { unoptimized: true },
  trailingSlash: true,
  transpilePackages: ["@codesandbox/sandpack-react"],
};

export default nextConfig;
