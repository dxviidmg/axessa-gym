// Shell omite esta página hasta confirmar el permiso de staff en el cliente.
// No validar navegación instantánea en este segmento condicionado por autenticación.
export const instant = false;

import { Suspense } from "react";

import ValidationFlow from "./validation-flow";

export default function ValidatePage({ params }: PageProps<"/admin/socios/[id]/validar">) {
  return (
    <Suspense fallback={<p className="text-neutral-400">Cargando…</p>}>
      <Flow params={params} />
    </Suspense>
  );
}

async function Flow({ params }: { params: PageProps<"/admin/socios/[id]/validar">["params"] }) {
  const { id } = await params;
  return <ValidationFlow id={Number(id)} />;
}
