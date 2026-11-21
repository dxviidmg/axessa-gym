"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { ADMIN_MODULES } from "@/lib/admin-modules";
import ModuleWorkbench from "../../../module-workbench";
import { useStaff } from "../../shell";

// ADM-001: cada módulo del backlog se abre en /admin/modulos/{id}.
// Mientras no exista su API, el contenido es la vista previa en memoria de ModuleWorkbench.
export default function ModulePage({ id }: { id: string }) {
  const { staff } = useStaff();
  const requested = Number(useSearchParams().get("gym"));
  const definition = ADMIN_MODULES.find((item) => item.id === id);
  const [gymId, setGymId] = useState(
    staff.gyms.find((g) => g.id === requested)?.id ?? staff.gyms[0]?.id,
  );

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

  // Los módulos de plataforma no pertenecen a una sucursal.
  if (definition.group === "Plataforma")
    return <ModuleWorkbench moduleId={definition.id} role={staff.role} gymId="platform" />;

  if (gymId === undefined)
    return (
      <p className="notice max-w-3xl">
        Tu usuario no tiene un gimnasio asignado. Pide ayuda al administrador.
      </p>
    );

  return (
    <div className="grid gap-6">
      {staff.gyms.length > 1 && (
        <div className="grid max-w-sm gap-2">
          <label htmlFor="module-gym" className="label">
            Sucursal
          </label>
          <select
            id="module-gym"
            className="input"
            value={gymId}
            onChange={(e) => setGymId(Number(e.target.value))}
          >
            {staff.gyms.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <ModuleWorkbench moduleId={definition.id} role={staff.role} gymId={String(gymId)} />
    </div>
  );
}
