// Shell omite esta página hasta confirmar el permiso de staff en el cliente.
// No validar navegación instantánea en este segmento condicionado por autenticación.
export const instant = false;

import { Suspense } from "react";

import BranchRedirect from "../branch-redirect";

// Ruta anterior (/admin/verificaciones?gym=): Verificaciones ahora vive en su sucursal (docs/12).
export default function Page() {
  return (
    <Suspense fallback={<p className="text-neutral-400">Cargando…</p>}>
      <BranchRedirect section="socios" tab="por-verificar" />
    </Suspense>
  );
}
