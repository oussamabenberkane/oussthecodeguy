import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // One root layout per language (and one for /admin), so there is no single
    // layout to wrap a 404 in. See src/app/global-not-found.tsx.
    globalNotFound: true,
  },
};

export default nextConfig;
