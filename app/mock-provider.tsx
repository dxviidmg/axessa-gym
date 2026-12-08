"use client";

import { useCallback, useEffect, useState } from "react";

import { API_BASE } from "@/lib/api-base";
import { DEMO_API_BASE } from "@/lib/demo-mode";
import MockPanel from "./mock-panel";
import { useSessionMode } from "./session-context";

// Mocks de API para diseñar pantallas antes de que exista el endpoint (docs/08-Flujo-contract-first.md).
// Solo en desarrollo y con NEXT_PUBLIC_API_MOCKING=enabled; en producción este código no se incluye.
const MOCKING = process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_API_MOCKING === "enabled";

// Un solo arranque por página: en desarrollo React ejecuta los efectos dos veces y MSW
// no permite iniciar el worker otra vez.
let starting: Promise<void> | null = null;
const startMocks = (demo: boolean) =>
  (starting ??= import("../mocks/browser")
    .then(({ worker }) =>
      worker.start({
        quiet: true,
        // Demo local (docs/14): una petición de negocio sin simulador falla y avisa; nunca llega al
        // backend real. Lo demás (HMR, estilos, scripts) sigue normal. Fuera de la demo: "bypass".
        onUnhandledRequest: demo
          ? (request, print) => {
              const url = new URL(request.url);
              if (url.pathname.startsWith(DEMO_API_BASE) || url.pathname.startsWith("/api/") || (API_BASE && request.url.startsWith(API_BASE))) print.error();
            }
          : "bypass",
      }),
    )
    // Datos de las pantallas en vista previa, coherentes con el modo elegido en el panel.
    .then(() => Promise.all([import("../mocks/world"), import("../lib/demo-data")]))
    .then(([world, demo]) => demo.registerDemoData(world.demoRows))
    .catch((error) => {
      starting = null;
      throw error;
    }));

export default function MockProvider({ children }: { children: React.ReactNode }) {
  if (!MOCKING) return children;
  return <WithMocks>{children}</WithMocks>;
}

function WithMocks({ children }: { children: React.ReactNode }) {
  const demo = useSessionMode() === "demo";
  const [state, setState] = useState<"starting" | "ready" | "failed">("starting");

  const start = useCallback(() => {
    // Las pantallas no se montan hasta que el service worker intercepta: así la primera
    // petición ya recibe el mock.
    startMocks(demo)
      .then(() => setState("ready"))
      .catch((error) => {
        console.error("No se pudieron iniciar los mocks de API", error);
        // En la demo no se continúa sin simulador: se mostraría el portal conectado al backend real.
        setState(demo ? "failed" : "ready");
      });
  }, [demo]);

  useEffect(() => start(), [start]);

  if (state === "failed")
    return (
      <div className="mx-auto grid max-w-xl gap-4 p-8">
        <p role="alert" className="notice">No pudo arrancar el simulador de la API. La demo local no continúa sin él para no conectarse al backend real.</p>
        <button
          type="button"
          className="primary w-fit"
          onClick={() => {
            setState("starting");
            start();
          }}
        >
          Reintentar
        </button>
      </div>
    );
  if (state === "starting") return <p className="p-6 text-sm text-neutral-400">Iniciando mocks de API…</p>;
  return (
    <>
      {children}
      <MockPanel demo={demo} />
    </>
  );
}
