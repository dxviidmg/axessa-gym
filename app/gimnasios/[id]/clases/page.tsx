// La sesión se confirma en el cliente: no validar navegación instantánea en este segmento.
export const instant = false;

import { Suspense } from "react";

import ClassAgenda from "./agenda";

export default function Page() {
  return (
    <Suspense fallback={<p className="text-neutral-400">Cargando…</p>}>
      <ClassAgenda />
    </Suspense>
  );
}
