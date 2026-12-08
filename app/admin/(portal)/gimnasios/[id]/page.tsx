// Shell omite esta página hasta confirmar el permiso de staff en el cliente.
// No validar navegación instantánea en este segmento condicionado por autenticación.
export const instant = false;

import { Suspense } from "react";

import LegacyRedirect from "../legacy-redirect";

// Ruta anterior de la ficha de sucursal: ahora es el Inicio de la sucursal (docs/12).
export default function GymPage({ params }: PageProps<"/admin/gimnasios/[id]">) {
  return (
    <Suspense fallback={<p role="status">Cargando sucursal…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/admin/gimnasios/[id]">["params"] }) {
  const { id } = await params;
  return <LegacyRedirect to={`/admin/s/${id}`} />;
}
