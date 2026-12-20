import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { DEMO_API_BASE, isDemoRequest } from "./lib/demo-mode";
import { isPublicPath, pathAllowed, portalFromHost, PORTALS } from "./lib/portals";

// Clerk protege todo, /admin incluido. El rol del personal lo decide la API (/api/me/).
const clerk = clerkMiddleware(async (auth, request) => {
  const portal = portalFromHost(request.headers.get("host") ?? request.nextUrl.host);
  const path = request.nextUrl.pathname;
  // La app del socio no tiene portada: con sesión abierta entra directo (la app instalada abre aquí
  // o en el login); sin sesión, al login.
  if (portal === "partner" && (path === "/" || (path === "/sign-in" && !request.nextUrl.search))) {
    const { userId } = await auth();
    if (userId) return NextResponse.redirect(new URL(PORTALS.partner.home, request.url));
  }
  if (portal !== "legacy" && path === "/") {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }
  if (!pathAllowed(portal, path)) {
    return NextResponse.redirect(new URL(PORTALS[portal].home, request.url));
  }
  if (!isPublicPath(path)) {
    await auth.protect({
      unauthenticatedUrl: new URL("/sign-in", request.url).toString(),
    });
  }
});

// Demo local sin Clerk (docs/14): se elige antes de autenticar y solo con la demo autorizada en el
// servidor y un host local. Conserva la separación de portales. Inicio de sesión, callbacks e
// invitaciones dependen de Clerk: regresan a la entrada de la demo. GymPartner sí entra (etapa 2),
// salvo su página de depuración, que lee datos de Clerk.
const DEMO_BLOCKED = ["/sign-in", "/auth", "/admin/invitacion"];

function demo(request: NextRequest) {
  const portal = portalFromHost(request.headers.get("host") ?? request.nextUrl.host);
  const path = request.nextUrl.pathname;
  // Si una petición de la API demo escapa del simulador del navegador, no se reenvía a ningún backend.
  if (path === DEMO_API_BASE || path.startsWith(`${DEMO_API_BASE}/`))
    return NextResponse.json(
      { code: "DEMO_NOT_SIMULATED", message: `La demo local no tiene simulador para ${request.method} ${path.slice(DEMO_API_BASE.length)}.`, detail: null },
      { status: 501 },
    );
  if (path === "/demo") return NextResponse.next();
  if (path === "/gimnasios/debug" || path.startsWith("/gimnasios/debug/")) return NextResponse.redirect(new URL("/gimnasios", request.url));
  if (path === "/" || DEMO_BLOCKED.some((p) => path === p || path.startsWith(`${p}/`))) return NextResponse.redirect(new URL("/demo", request.url));
  if (!pathAllowed(portal, path)) return NextResponse.redirect(new URL(PORTALS[portal].home, request.url));
  return NextResponse.next();
}

export default function proxy(request: NextRequest, event: NextFetchEvent) {
  if (isDemoRequest(process.env, request.headers.get("host") ?? request.nextUrl.host)) return demo(request);
  return clerk(request, event);
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
