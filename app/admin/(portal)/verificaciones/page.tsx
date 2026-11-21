// Shell omite esta página hasta confirmar el permiso de staff en el cliente.
// No validar navegación instantánea en este segmento condicionado por autenticación.
export const instant = false;

import { Suspense } from "react";

import Queue from "./queue";

export default function VerificationsPage() {
  return (
    <>
      <h1 className="mb-[14px] title">Verificaciones</h1>
      <p className="mb-6 text-neutral-400">
        Socios que esperan validar su identidad. Sin identidad validada no entran al gimnasio.
      </p>
      <Suspense fallback={<p className="text-neutral-400">Cargando…</p>}>
        <Queue />
      </Suspense>
    </>
  );
}
