import type { NextConfig } from "next";

// cacheComponents (and partialPrefetching, which requires it) are intentionally off:
// every page reads the session cookie, so plain dynamic rendering is simpler. See PLAN.md §12.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
