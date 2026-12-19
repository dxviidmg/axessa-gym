// Modo demo local sin Clerk (docs/14). La decisión se toma en el servidor con el entorno y el host;
// ninguna query, cookie o localStorage lo habilita.

export const DEMO_API_BASE = "/__demo_api__";

// Hosts permitidos exactos (el puerto se ignora). app.localhost es GymPartner (etapa 2, docs/14 §13).
export const DEMO_HOSTS = ["localhost", "127.0.0.1", "admin.localhost", "console.localhost", "app.localhost"] as const;

type Env = Record<string, string | undefined>;

export type DemoSetup = { enabled: false; error: null } | { enabled: true; error: null } | { enabled: false; error: string };

// ¿Está pedida la demo y la configuración es válida?
export function demoSetup(env: Env): DemoSetup {
  if (env.LOCAL_REVIEW_MODE !== "true") return { enabled: false, error: null };
  if (env.NODE_ENV !== "development")
    return { enabled: false, error: "LOCAL_REVIEW_MODE solo funciona con el servidor de desarrollo (next dev). Quítalo para producción." };
  if (env.NEXT_PUBLIC_API_MOCKING !== "enabled")
    return { enabled: false, error: "La demo local necesita NEXT_PUBLIC_API_MOCKING=enabled. Usa npm run dev:demo." };
  return { enabled: true, error: null };
}

export const hostnameOf = (host: string) => host.trim().toLowerCase().replace(/:\d+$/, "");

export const demoAllowedHost = (host: string) => (DEMO_HOSTS as readonly string[]).includes(hostnameOf(host));

// Demo activa para esta petición: configuración válida y host local permitido.
export const isDemoRequest = (env: Env, host: string) => demoSetup(env).enabled && demoAllowedHost(host);
