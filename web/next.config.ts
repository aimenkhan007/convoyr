import type { NextConfig } from "next";
import path from "node:path";

// Every app page is per-user and reads auth cookies, so Cache Components stays off.
const nextConfig: NextConfig = {
  cacheComponents: false,
  turbopack: {
    root: path.join(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
