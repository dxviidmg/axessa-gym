import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { pathAllowed, portalFromHost, PORTALS } from "./lib/portals";

// Clerk protege todo, /admin incluido. El rol del personal lo decide la API (/api/me/).
export default clerkMiddleware(async (auth, request) => {
  const portal = portalFromHost(request.headers.get("host") ?? request.nextUrl.host);
  const path = request.nextUrl.pathname;
  if (portal !== "legacy" && path === "/") {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }
  if (!pathAllowed(portal, path)) {
    return NextResponse.redirect(new URL(PORTALS[portal].home, request.url));
  }
  const isPublic = path === "/" || path === "/sign-in" || path.startsWith("/sign-in/");
  if (!isPublic) {
    await auth.protect({
      unauthenticatedUrl: new URL("/sign-in", request.url).toString(),
    });
  }
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
