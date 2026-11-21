import Link from "next/link";

// El shell espera la asignación de superadmin antes de montar esta página.
export const instant = false;

export default function PlatformPage() {
  return <>
    <p className="eyebrow mb-2">Consola Axessa</p>
    <h1 className="title mb-3">Administración de la plataforma</h1>
    <p className="muted mb-6">Gestiona el alcance de las organizaciones que utilizan Axessa.</p>
    <section className="card mb-6">
      <h2 className="font-display text-xl mb-2">Consulta de gimnasios</h2>
      <p className="muted mb-4">Consulta las sucursales que el backend autoriza a tu cuenta.</p>
      <Link href="/admin/gimnasios" className="primary">Ver gimnasios</Link>
    </section>
    <section className="panel">
      <h2 className="font-display text-xl mb-3">Funciones pendientes de integración</h2>
      <ul className="list-disc pl-5 space-y-2 text-neutral-400">
        <li>Crear organizaciones e invitar a su owner.</li>
        <li>Habilitar módulos y definir límites por organización.</li>
        <li>Administrar el estado del servicio y consultar su auditoría.</li>
      </ul>
      <p className="caption mt-4">Estas funciones aún no están disponibles desde esta consola.</p>
    </section>
  </>;
}
