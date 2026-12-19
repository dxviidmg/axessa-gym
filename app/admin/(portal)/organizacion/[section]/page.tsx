// Shell omite esta página hasta confirmar el permiso de staff en el cliente.
// No validar navegación instantánea en este segmento condicionado por autenticación.
export const instant = false;

import { Suspense } from "react";

import OrgPage from "./org-page";

// Lo que es de toda la organización: /admin/organizacion/{sección} (docs/12 §4.3).
export default function OrganizationSectionPage({ params }: PageProps<"/admin/organizacion/[section]">) {
  return (
    <Suspense fallback={<p role="status" className="muted">Cargando…</p>}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: PageProps<"/admin/organizacion/[section]">["params"] }) {
  const { section } = await params;
  return <OrgPage sectionId={section} />;
}
