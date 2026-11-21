// Shell omite esta página hasta confirmar el permiso de staff en el cliente.
// No validar navegación instantánea en este segmento condicionado por autenticación.
export const instant = false;

import { Suspense } from "react";

import MembersList from "./members-list";

export default function MembersPage() {
  return (
    <>
      <h1 className="mb-[14px] title">Socios</h1>
      <p className="mb-6 text-neutral-400">
        Busca a un socio y valida su identidad en su primera visita.
      </p>
      <Suspense fallback={<p className="text-neutral-400">Cargando…</p>}>
        <MembersList />
      </Suspense>
    </>
  );
}
