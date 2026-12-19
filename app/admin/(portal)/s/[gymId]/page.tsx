// Shell omite esta página hasta confirmar el permiso de staff en el cliente.
// No validar navegación instantánea en este segmento condicionado por autenticación.
export const instant = false;

import { Suspense } from "react";

import BranchHome from "./branch-home";

// Inicio de una sucursal (docs/12 §4.4): guía mientras está en borrador.
export default function BranchHomePage({ params }: PageProps<"/admin/s/[gymId]">) {
  return (
    <Suspense fallback={<p role="status" className="muted">Cargando sucursal…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/admin/s/[gymId]">["params"] }) {
  const { gymId } = await params;
  return <BranchHome gymId={Number(gymId)} />;
}
