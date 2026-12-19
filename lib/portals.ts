export type Portal = "partner" | "staff" | "platform" | "legacy";

export function portalFromHost(host: string): Portal {
  const hostname = host.toLowerCase().split(":")[0];
  const domain = process.env.NEXT_PUBLIC_PORTAL_DOMAIN?.trim().toLowerCase();
  const roots = ["localhost", ...(domain ? [domain] : [])];
  for (const root of roots) {
    if (hostname === `app.${root}`) return "partner";
    if (hostname === `admin.${root}`) return "staff";
    if (hostname === `console.${root}`) return "platform";
  }
  return "legacy";
}

export const PORTALS = {
  partner: { name: "GymPartner", title: "Inicia sesión", description: "Tu membresía, tus pagos y tu acceso al gimnasio.", home: "/gimnasios" },
  staff: { name: "GymStaff", title: "Accede a tu gimnasio", description: "Portal para propietarios, managers y recepción.", home: "/admin" },
  platform: { name: "Consola Axessa", title: "Administración de Axessa", description: "Acceso exclusivo para superadministradores de la plataforma.", home: "/platform" },
  legacy: { name: "Axessa", title: "Inicia sesión", description: "Entra a tu cuenta del gimnasio.", home: "/auth/callback" },
} as const;

export function canEnterPortal(portal: Portal, role?: string): boolean {
  if (portal === "platform") return role === "superadmin";
  if (portal === "staff") return ["owner", "manager", "receptionist"].includes(role ?? "");
  return true;
}

// Rutas que se abren sin sesión. La invitación de personal (docs/11) debe abrirse antes de
// iniciar sesión: la propia página ofrece registrarse o entrar y regresa a la misma liga.
export function isPublicPath(path: string): boolean {
  return path === "/" || path === "/sign-in" || path.startsWith("/sign-in/") || isSignUpPath(path) || path === "/admin/invitacion";
}

// Registro abierto solo para socios. El personal se registra desde la liga de su invitación.
const isSignUpPath = (path: string) => path === "/sign-up" || path.startsWith("/sign-up/");

// Separación de navegación; la autorización real de cada operación pertenece a Django.
export function pathAllowed(portal: Portal, path: string): boolean {
  if (portal === "legacy") return true;
  if (path === "/" || path === "/sign-in" || path.startsWith("/sign-in/") || path.startsWith("/auth/") || path.startsWith("/api/")) return true;
  if (portal === "partner") return path === "/gimnasios" || path.startsWith("/gimnasios/") || isSignUpPath(path);
  if (portal === "staff") return path === "/admin" || path.startsWith("/admin/");
  return path === "/platform" || path.startsWith("/platform/") || path === "/admin" || path.startsWith("/admin/");
}
