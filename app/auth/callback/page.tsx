"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useClerk, useUser } from "@clerk/nextjs";
import { usePortal } from "../../portal-context";
import { canEnterPortal, PORTALS } from "@/lib/portals";

import { useApi } from "../../gimnasios/use-api";

// El personal entra al portal; los socios, a sus gimnasios. El rol lo decide la API.
function PostSignInRedirect() {
  const { isLoaded, isSignedIn } = useUser();
  const api = useApi();
  const router = useRouter();
  const portal = usePortal();
  // Liga del alta en mostrador: al terminar, al gimnasio donde lo inscribieron.
  const rawNext = useSearchParams().get("next");
  const next = rawNext && /^\/gimnasios(\/\d+)?$/.test(rawNext) ? rawNext : null;
  const { signOut } = useClerk();
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) return router.replace("/sign-in");
    const controller = new AbortController();
    api("/api/me/", { signal: controller.signal })
      .then(({ res, body }) => {
        if (controller.signal.aborted) return;
        if (!res.ok || !body || typeof body !== "object" || !("id" in body)) {
          throw new Error("No pudimos consultar tus permisos. Verifica que el backend esté disponible e intenta de nuevo.");
        }
        if (!canEnterPortal(portal, body.staff?.role)) {
          setError(`Tu cuenta no tiene acceso a ${PORTALS[portal].name}. Solicita la asignación correspondiente o entra con otra cuenta.`);
          return;
        }
        const destination = portal === "legacy"
          ? body.staff?.role === "superadmin" ? "/platform" : body.staff ? "/admin" : next ?? "/gimnasios"
          : portal === "partner" && next ? next : PORTALS[portal].home;
        router.replace(destination);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("No pudimos consultar tus permisos. Revisa la conexión con el backend e intenta de nuevo.");
      });
    return () => controller.abort();
  }, [isLoaded, isSignedIn, api, router, portal, attempt, next]);

  const admin = portal === "staff" || portal === "platform";
  const body = <>
    <h1 className="title mb-4">{PORTALS[portal].name}</h1>
    {error ? <>
      <p role="alert" className="notice mb-4">{error}</p>
      <button className="primary w-full" onClick={() => { setError(null); setAttempt(value => value + 1); }}>Reintentar</button>
      <button className="secondary mt-3 w-full" onClick={() => void signOut({ redirectUrl: "/sign-in" })}>Cerrar sesión y cambiar de cuenta</button>
    </> : <p role="status">Comprobando tu acceso…</p>}
  </>;

  // El personal y la consola ven el estilo del portal admin desde la comprobación de acceso.
  if (admin) return <div className="admin-ui admin-login-page"><main className="flex-1 px-4"><section className="panel admin-login-card">{body}</section></main></div>;
  return <main className="mx-auto w-full max-w-[520px] px-6 py-12">{body}</main>;
}

// useSearchParams necesita Suspense para compilar la página.
export default function Page() {
  return (
    <Suspense>
      <PostSignInRedirect />
    </Suspense>
  );
}
