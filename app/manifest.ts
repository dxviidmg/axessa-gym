import type { MetadataRoute } from "next";

// App genérica de Axessa. La página de cada sucursal declara su propio manifest con su nombre e ícono
// (app/gimnasios/[id]/layout.tsx).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Axessa",
    short_name: "Axessa",
    start_url: "/gimnasios",
    display: "standalone",
    background_color: "#000000",
    theme_color: "#000000",
    lang: "es-MX",
    icons: [
      { src: "/app-icon-default.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/app-icon-default.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
