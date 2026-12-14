import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Build static HTML into out/, which the FastAPI backend serves. Cache
  // Components and Partial Prefetching are not supported with static exports.
  output: "export",
  // Emit /draft/index.html rather than /draft.html, so the backend's static file
  // server finds every page without rewrite rules.
  trailingSlash: true,
  turbopack: {
    // Pin the root to this app; a stray lockfile in a parent directory would
    // otherwise confuse root detection.
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
