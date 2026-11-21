// Shell omite esta página hasta confirmar el permiso de staff en el cliente.
// No validar navegación instantánea en este segmento condicionado por autenticación.
export const instant = false;

import { Suspense } from "react";

import ModulePage from "./module-page";

export default function AdminModulePage({ params }: PageProps<"/admin/modulos/[id]">) {
  return (
    <Suspense fallback={<p role="status" className="text-neutral-400">Cargando módulo…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/admin/modulos/[id]">["params"] }) {
  const { id } = await params;
  return <ModulePage id={id} />;
}
