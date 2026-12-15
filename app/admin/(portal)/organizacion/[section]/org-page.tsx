"use client";

import Link from "next/link";

import { chainBranding } from "@/lib/chain-branding";
import { branchHref, orgSections } from "@/lib/navigation";
import ModuleWorkbench from "../../../module-workbench";
import BrandSettings from "./brand-settings";
import LogoSettings from "./logo-settings";
import TeamPage from "../../modulos/[id]/team";
import { lastBranch, useBranches } from "../../branches";
import { useGymExperience, useStaff } from "../../shell";

// Lo que es de toda la organización (docs/12 §2): personal, marca, pagos, auditoría, paquete
// y, con varias sucursales, el comparativo de reportes.
export default function OrgPage({ sectionId }: { sectionId: string }) {
  const me = useStaff();
  const multi = useGymExperience()?.mode === "multi";
  const { gyms } = useBranches();
  const section = orgSections(me.staff.role, multi).find((s) => s.id === sectionId);

  if (!section)
    return (
      <div className="grid max-w-3xl gap-4">
        <p role="alert" className="notice">Esta sección no existe o no está disponible para tu rol.</p>
        <Link href="/admin" className="quiet w-fit">Volver al inicio</Link>
      </div>
    );

  if (section.id === "personal") {
    const last = lastBranch();
    const initial = gyms?.find((g) => g.id === last)?.id ?? gyms?.[0]?.id ?? me.staff.gyms[0]?.id ?? 0;
    return <TeamPage initialGymId={initial} />;
  }
  if (section.module) return <ModuleWorkbench moduleId={section.module} role={me.staff.role} gymId="org" />;

  return (
    <div className="grid max-w-4xl gap-6">
      <div>
        <p className="eyebrow mb-2">{multi ? "Toda la cadena" : "Tu organización"}</p>
        <h1 className="title mb-2">{section.title}</h1>
        <p className="muted">{section.description}</p>
      </div>

      {section.id === "marca" && (
        <section className="panel grid gap-3">
          <p className="label">Nombre de la cadena</p>
          <p className="text-2xl font-bold">{chainBranding.name}</p>
          <p className="notice">El nombre y el logotipo los ven tus socios en la app. Editarlos desde aquí aún no está disponible.</p>
        </section>
      )}
      {section.id === "marca" && <><LogoSettings /><BrandSettings /></>}

      {section.id === "paquete" && (
        <section className="panel grid gap-3">
          {me.tenant ? (
            <dl className="grid gap-3 sm:grid-cols-3">
              <div><dt className="label">Tipo</dt><dd className="mt-1 font-semibold">{me.tenant.gym_management_mode === "single" ? "Una sucursal" : "Varias sucursales"}</dd></div>
              <div><dt className="label">Sucursales</dt><dd className="mt-1 font-semibold">{me.tenant.gym_count} de {me.tenant.gym_limit ?? "sin límite"}</dd></div>
              <div><dt className="label">Puedes crear más</dt><dd className="mt-1 font-semibold">{me.tenant.can_create_gym ? "Sí" : "No"}</dd></div>
            </dl>
          ) : (
            <p className="notice">El paquete de tu organización aún no está disponible.</p>
          )}
          <p className="caption">Para cambiar tu paquete, contacta a Axessa.</p>
        </section>
      )}

      {section.id === "reportes" && (
        <section className="panel grid gap-4">
          <p className="notice">El comparativo por sucursal (una fila por sucursal y un total, docs/12 §7.1) llega en una entrega posterior. Mientras tanto, abre los reportes de cada sucursal.</p>
          <ul className="grid gap-2">
            {(gyms ?? []).map((gym) => (
              <li key={gym.id}>
                <Link className="secondary" href={branchHref(gym.id, "reportes")}>Reportes de {gym.name}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
