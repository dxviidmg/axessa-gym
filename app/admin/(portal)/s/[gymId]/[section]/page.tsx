// Shell omite esta página hasta confirmar el permiso de staff en el cliente.
// No validar navegación instantánea en este segmento condicionado por autenticación.
export const instant = false;

import { Suspense } from "react";

import SectionPage from "./section-page";

// Una sección de la sucursal: /admin/s/{sucursal}/{sección}?tab={pestaña} (docs/12 §4.3).
export default function BranchSectionPage({ params }: PageProps<"/admin/s/[gymId]/[section]">) {
  return (
    <Suspense fallback={<p role="status" className="muted">Cargando…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/admin/s/[gymId]/[section]">["params"] }) {
  const { gymId, section } = await params;
  return <SectionPage gymId={Number(gymId)} sectionId={section} />;
}
