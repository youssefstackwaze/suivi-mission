import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Sortie autonome pour une image Docker légère (.next/standalone + server.js)
  output: "standalone",
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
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
