"use client";

import CreateGymLink from "../gimnasios/create-gym-link";
import { useStaff } from "../shell";

// El superadmin no ve "Toda la cadena": ve las sucursales que puede asistir (D-64).
export default function ChainHeader() {
  const assisting = useStaff().staff.role === "superadmin";
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div>
        <p className="eyebrow mb-2">{assisting ? "Asistencia de Axessa" : "Toda la cadena"}</p>
        <h1 className="mb-2 title">{assisting ? "Sucursales autorizadas" : "Sucursales"}</h1>
        <p className="text-neutral-400">
          {assisting ? "Sucursales a las que puedes dar asistencia, con su organización." : "Elige una sucursal para operarla o configurarla."}
        </p>
      </div>
      <CreateGymLink />
    </div>
  );
}
