"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useSyncExternalStore } from "react";

import { DEMO_API_BASE } from "@/lib/demo-mode";
import { DEMO_PROFILE_KEY, findProfile, findScenario, parseSession } from "@/lib/demo-profiles";
import catalogo from "../../mocks/fixtures/staff-gyms/catalogo.json";
import { SessionProvider, type AppSession } from "../session-context";

// Adaptador demo (docs/14): sesión simulada en este navegador, sin Clerk, sin claves ni tokens.
// La API va al prefijo local /__demo_api__, que solo responde el simulador (MSW).

const subscribe = (notify: () => void) => {
  window.addEventListener("storage", notify);
  return () => window.removeEventListener("storage", notify);
};
const read = () => {
  try {
    return localStorage.getItem(DEMO_PROFILE_KEY) ?? "";
  } catch {
    return "";
  }
};
// En el servidor aún no se conoce la sesión: "pending" evita mostrar o redirigir antes de tiempo.
const SERVER = "pending";

const leave = (to: string) => {
  try {
    localStorage.removeItem(DEMO_PROFILE_KEY);
  } catch {}
  window.location.assign(to);
};

export default function DemoSession({ children }: { children: React.ReactNode }) {
  const raw = useSyncExternalStore(subscribe, read, () => SERVER);
  const pathname = usePathname();
  const router = useRouter();
  const session = useMemo(() => (raw === SERVER ? null : parseSession(raw)), [raw]);
  const entry = pathname === "/demo";
  const missing = raw !== SERVER && !session && !entry;

  // Sin perfil elegido, cualquier pantalla lleva a la entrada de la demo y regresa después.
  useEffect(() => {
    if (missing) router.replace(`/demo?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  }, [missing, router]);

  const value = useMemo<AppSession>(
    () => ({
      mode: "demo",
      apiBase: DEMO_API_BASE,
      getToken: async () => null,
      signOut: () => leave("/demo"),
      onUnauthorized: () => leave("/demo?motivo=sesion"),
      demo: session,
      ready: true,
      identity: null,
    }),
    [session],
  );

  if (!entry && (raw === SERVER || !session)) return <p className="p-6 text-sm text-neutral-400">Abriendo la demo local…</p>;
  return (
    <SessionProvider value={value}>
      {!entry && session && <DemoBanner profileId={session.profile} scenarioId={session.scenario} pathname={pathname} />}
      {children}
    </SessionProvider>
  );
}

function DemoBanner({ profileId, scenarioId, pathname }: { profileId: string; scenarioId: string; pathname: string }) {
  const profile = findProfile(profileId);
  const scenario = findScenario(profileId, scenarioId);
  const gymId = Number(pathname.match(/^\/(?:admin\/s|gimnasios)\/(\d+)/)?.[1]);
  const gym = catalogo.find((g) => g.id === gymId)?.name;
  return (
    <div className="demo-banner demo-banner-fixed" role="note" aria-label="Demo local · Datos ficticios · Sin conexión al gimnasio">
      <strong>Demo local · Datos ficticios · Sin conexión al gimnasio</strong>
      <span>
        {profile?.title} · {scenario?.label}
        {gym ? ` · ${gym}` : ""}
      </span>
      <Link href="/demo?cambiar=1">Cambiar perfil</Link>
    </div>
  );
}
