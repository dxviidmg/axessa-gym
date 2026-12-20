import { API_BASE } from "@/lib/api-base";

// Manifest de la app instalada de una sucursal: nombre, color e ícono desde la API pública
// (GET public/gyms/{id}/app/). Público como cualquier manifest: el proxy no lo protege (.webmanifest).
// Si la API no responde, queda la app genérica de Axessa.

type GymApp = { name: string; icon_url: string | null; theme_color: string };

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return new Response("Not found", { status: 404 });
  let app: GymApp | null = null;
  if (API_BASE) {
    try {
      const res = await fetch(`${API_BASE}/api/public/gyms/${id}/app/`, { cache: "no-store" });
      if (res.ok) app = (await res.json()) as GymApp;
    } catch {}
  }
  const version = app?.icon_url ? new URL(app.icon_url).searchParams.get("v") ?? "" : "";
  const icon = app?.icon_url ? `/gimnasios/${id}/app-icon.png?v=${version}` : "/app-icon-default.png";
  const manifest = {
    id: `/gimnasios/${id}`,
    name: app?.name ?? "Axessa",
    short_name: app?.name ?? "Axessa",
    start_url: `/gimnasios/${id}`,
    scope: "/",
    display: "standalone",
    background_color: "#000000",
    theme_color: app?.theme_color ?? "#000000",
    lang: "es-MX",
    icons: [
      { src: icon, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: icon, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=300" },
  });
}
