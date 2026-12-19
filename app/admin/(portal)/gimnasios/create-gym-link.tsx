"use client";
import Link from "next/link";
import { Plus } from "lucide-react";
import { useGymExperience, useStaff } from "../shell";

export default function CreateGymLink() {
  const { staff } = useStaff();
  const experience = useGymExperience();
  if (staff.role !== "owner") return null;
  // Con el paquete confirmado, el botón depende del límite. Sin paquete (modo unknown) se conserva
  // la vista previa de creación, que no guarda nada; el backend valida el límite al crear.
  if (experience && experience.mode !== "unknown" && !experience.canCreate) return null;
  return <Link href="/admin/gimnasios/nuevo" className="primary"><Plus size={18} aria-hidden />Crear sucursal</Link>;
}
