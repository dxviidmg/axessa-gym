// La sesión se confirma en el cliente: no validar navegación instantánea en este segmento.
export const instant = false;

import { Suspense } from "react";

import GymView from "./gym-view";

export default function GymPage() {
  return (
    <Suspense fallback={<p className="text-neutral-400">Cargando…</p>}>
      <GymView />
    </Suspense>
  );
}
