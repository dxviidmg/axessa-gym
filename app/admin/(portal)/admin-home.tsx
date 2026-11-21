"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useGymExperience, useStaff } from "./shell";

// El owner entra según su paquete: un solo gym abre su configuración (o la creación del primero);
// multi o paquete aún desconocido, el listado. Los demás roles, a su directorio.
export default function AdminHome() {
  const { staff } = useStaff();
  const experience = useGymExperience();
  const router = useRouter();
  const invalid = experience?.mode === "invalid";
  const destination =
    staff.role === "superadmin"
      ? "/admin/gimnasios"
      : experience
        ? experience.home
        : "/admin/verificaciones";

  useEffect(() => {
    if (!invalid) router.replace(destination);
  }, [invalid, destination, router]);

  // Paquete y sucursales no coinciden: no elegir un gym arbitrario ni redirigir.
  if (invalid)
    return (
      <p role="alert" className="notice max-w-3xl">
        {experience?.message}
      </p>
    );
  return <p className="text-neutral-400">Cargando…</p>;
}
