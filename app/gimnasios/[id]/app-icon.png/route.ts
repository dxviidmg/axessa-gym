import { API_BASE } from "@/lib/api-base";

// Ícono de la app instalada de una sucursal, servido desde el mismo dominio de la app (lo pide el
// navegador al instalar, sin sesión). Sin ícono propio, el de Axessa.

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fallback = () => Response.redirect(new URL("/app-icon-default.png", request.url), 302);
  if (!/^\d+$/.test(id) || !API_BASE) return fallback();
  try {
    const res = await fetch(`${API_BASE}/api/public/gyms/${id}/app-icon/`, { cache: "no-store" });
    if (!res.ok || res.headers.get("content-type") !== "image/png") return fallback();
    return new Response(await res.arrayBuffer(), {
      headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return fallback();
  }
}
