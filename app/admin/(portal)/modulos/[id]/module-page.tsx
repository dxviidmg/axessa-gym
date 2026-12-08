"use client";
import Link from "next/link";
import { ADMIN_MODULES } from "@/lib/admin-modules";
import { moduleHref } from "@/lib/navigation";
import ModuleWorkbench from "../../../module-workbench";
import { Redirect, useTargetBranch } from "../../branches";
import { useStaff } from "../../shell";

// Ruta anterior /admin/modulos/{id}?gym= (ADM-001). Cada módulo ahora vive en su sucursal o en la
// organización (docs/12 §4.3): aquí solo se redirige. Los de la plataforma (superadmin) se quedan.
export default function ModulePage({ id }: { id: string }) {
  const { staff } = useStaff();
  const definition = ADMIN_MODULES.find((item) => item.id === id);
  const gymId = useTargetBranch(staff.gyms);
  if (!definition || !definition.roles.includes(staff.role))
    return (
      <div className="grid max-w-3xl gap-4">
        <p role="alert" className="notice">
          Este módulo no existe o no está disponible para tu rol.
        </p>
        <Link href="/admin" className="quiet w-fit">
          Volver al inicio
        </Link>
      </div>
    );
  if (definition.group === "Plataforma")
    return <ModuleWorkbench moduleId={definition.id} role={staff.role} gymId="platform" />;
  return <Redirect to={gymId ? moduleHref(definition.id, gymId) : null} />;
}
