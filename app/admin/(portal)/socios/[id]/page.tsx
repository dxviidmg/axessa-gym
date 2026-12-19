// Shell omite esta página hasta confirmar el permiso de staff en el cliente.
// No validar navegación instantánea en este segmento condicionado por autenticación.
export const instant = false;

import { Suspense } from "react";

import MemberView from "./member-view";

export default function MemberPage({ params }: PageProps<"/admin/socios/[id]">) {
  return (
    <Suspense fallback={<p className="text-neutral-400">Cargando…</p>}>
      <Member params={params} />
    </Suspense>
  );
}

async function Member({ params }: { params: PageProps<"/admin/socios/[id]">["params"] }) {
  const { id } = await params;
  return <MemberView id={Number(id)} />;
}
