import type { NextConfig } from "next";

// La demo local sin Clerk (docs/14) nunca se permite en producción: fallar en lugar de abrir el acceso.
if (process.env.LOCAL_REVIEW_MODE === "true" && process.env.NODE_ENV === "production") {
  throw new Error("LOCAL_REVIEW_MODE=true no se permite en producción (next build / next start). Quítalo del entorno.");
}

const nextConfig: NextConfig = {
  // Host local usado para probar desde la red; solo aplica al servidor dev.
  allowedDevOrigins: ["192.168.100.3", "app.localhost", "admin.localhost", "console.localhost"],
  cacheComponents: true,
  experimental: {
    // La caché en disco de Turbopack servía un globals.css viejo aunque el archivo cambiara
    // (docs/14 y 18). Sin ella, cada arranque y cada cambio recompila los estilos.
    turbopackFileSystemCacheForDev: false,
  },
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
