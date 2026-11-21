import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Host local usado para probar desde la red; solo aplica al servidor dev.
  allowedDevOrigins: ["192.168.100.3", "app.localhost", "admin.localhost", "console.localhost"],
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
