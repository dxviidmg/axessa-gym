"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { lastBranch } from "./branches";
import { useGymExperience, useStaff } from "./shell";

// /admin lleva al último contexto o al único (docs/12 §4.3):
// - owner con una sucursal: su Inicio (o crear la primera);
// - owner con varias: la última sucursal usada o "Toda la cadena";
// - manager y recepción: su sucursal;
// - superadmin: la cadena.
export default function AdminHome() {
  const { staff } = useStaff();
  const experience = useGymExperience();
  const router = useRouter();
  const invalid = experience?.mode === "invalid";

  useEffect(() => {
    if (invalid) return;
    const last = lastBranch();
    const assigned = staff.gyms.map((g) => g.id);
    const destination =
      staff.role === "superadmin"
        ? "/admin/cadena"
        : experience?.mode === "multi"
          ? last && assigned.includes(last) ? `/admin/s/${last}` : "/admin/cadena"
          : experience
            ? experience.home
            : assigned[0]
              ? `/admin/s/${assigned[0]}`
              : null;
    if (destination) router.replace(destination);
  }, [invalid, experience, staff, router]);

  // Paquete y sucursales no coinciden: no elegir un gym arbitrario ni redirigir.
  if (invalid)
    return (
      <p role="alert" className="notice max-w-3xl">
        {experience?.message}
      </p>
    );
  if (staff.role !== "owner" && staff.role !== "superadmin" && !staff.gyms.length)
    return <p className="notice max-w-3xl">Tu usuario no tiene una sucursal asignada. Pide ayuda al propietario.</p>;
  return <p className="text-neutral-400">Cargando…</p>;
}
