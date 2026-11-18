"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useStaff } from "./shell";

// El owner entra a la vista de todos sus gimnasios; los demas, a su directorio.
export default function AdminHome() {
  const { staff } = useStaff();
  const router = useRouter();
  useEffect(() => {
    router.replace(
      staff.role === "owner" || staff.role === "superadmin"
        ? "/admin/gimnasios"
        : "/admin/verificaciones",
    );
  }, [staff.role, router]);
  return <p className="text-neutral-400">Cargando…</p>;
}
