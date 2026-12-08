"use client";

import { useState } from "react";

import { resetMockData } from "../mocks/created-gyms";
import { activeScenario, chooseScenario, ENDPOINTS, type Endpoint, type EndpointKey } from "../mocks/scenarios";

// Panel de desarrollo para cambiar el escenario de cada endpoint simulado.
// Al cambiar se recarga la página para que todas las pantallas lean la misma respuesta.
// En la demo local el usuario se elige en "Cambiar perfil": aquí no se muestra para no desalinear la sesión.
export default function MockPanel({ demo = false }: { demo?: boolean }) {
  const [open, setOpen] = useState(false);
  const keys = (Object.keys(ENDPOINTS) as EndpointKey[]).filter((key) => !(demo && key === "me"));

  return (
    <div className="fixed right-4 bottom-4 z-[200] text-sm">
      {open && (
        <section
          aria-label="Escenarios de mocks"
          className="mb-2 grid max-h-[75vh] overflow-y-auto w-80 max-w-[calc(100vw-2rem)] gap-4 rounded-xl border border-neutral-700 bg-neutral-950 p-4 text-white shadow-2xl"
        >
          <div>
            <p className="font-bold">Mocks de API</p>
            <p className="text-xs text-neutral-400">Respuestas simuladas. Se recarga la página al cambiar.</p>
            <p className="mt-2 text-xs text-neutral-400">
              Bellwort · Unión está en operación (socios, pagos, clases…) salvo en «Owner · un gym». Las demás sucursales siguen la
              guía: en preparación todo está vacío; con la guía en «Activa» muestran datos de operación.
            </p>
          </div>
          {keys.map((key) => {
            const endpoint: Endpoint = ENDPOINTS[key];
            return (
              <label key={key} className="grid gap-1">
                <span className="font-semibold">{endpoint.label}</span>
                <span className="font-mono text-xs text-neutral-400">{endpoint.route}</span>
                <select
                  className="input mt-1"
                  defaultValue={activeScenario(key)}
                  onChange={(event) => {
                    chooseScenario(key, event.target.value);
                    window.location.reload();
                  }}
                >
                  {Object.entries(endpoint.scenarios).map(([name, scenario]) => (
                    <option key={name} value={name}>
                      {scenario.label}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
          <div className="grid gap-1 border-t border-neutral-800 pt-3">
            <button
              type="button"
              className="secondary w-full"
              onClick={() => {
                resetMockData();
                window.location.reload();
              }}
            >
              Reiniciar datos simulados
            </button>
            <p className="text-xs text-neutral-400">Borra las sucursales, planes, invitaciones y políticas creadas en este navegador.</p>
          </div>
        </section>
      )}
      <button
        type="button"
        className="ml-auto flex min-h-11 items-center gap-2 rounded-full border border-neutral-700 bg-neutral-950 px-4 font-bold text-white shadow-lg"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span aria-hidden className="size-2 rounded-full bg-white" />
        Mocks
      </button>
    </div>
  );
}
