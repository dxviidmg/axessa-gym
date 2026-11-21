"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { useStaffApi } from "../../staff-api";
import { useStaff } from "../shell";

type GymRow = { id: number; name: string; members: number; pending_verification: number };

export default function GymsOverview() {
  const { staff } = useStaff();
  const api = useStaffApi();
  const [gyms, setGyms] = useState<GymRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<GymRow[]>("staff/gyms/")
      .then(({ res, body }) => {
        if (!res.ok || !body) throw new Error();
        setGyms(body);
      })
      .catch(() => setError("No pudimos cargar los gimnasios. Intenta de nuevo."));
  }, [api]);

  if (staff.role !== "owner" && staff.role !== "superadmin")
    return <p className="notice">Esta vista es solo para el owner.</p>;
  if (error)
    return (
      <p role="alert" className="error">
        {error}
      </p>
    );
  if (!gyms) return <p className="text-neutral-400">Cargando…</p>;

  const total = gyms.reduce((n, g) => n + g.members, 0);
  const pending = gyms.reduce((n, g) => n + g.pending_verification, 0);

  return (
    <div className="grid gap-6">
      <dl className="grid max-w-3xl grid-cols-3 gap-3">
        <Stat label="Gimnasios" value={gyms.length} />
        <Stat label="Socios" value={total} />
        <Stat label="Por validar" value={pending} />
      </dl>

      {gyms.length === 0 && <p className="notice">Aún no hay gimnasios.</p>}

      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {gyms.map((g) => (
          <li key={g.id} className="card grid gap-3">
            <h2 className="font-display text-[1.5rem] font-medium">{g.name}</h2>
            <p className="caption tabular-nums">
              {g.members} {g.members === 1 ? "socio" : "socios"} ·{" "}
              {g.pending_verification === 0
                ? "Sin pendientes"
                : `${g.pending_verification} por validar`}
            </p>
            <div className="flex flex-wrap gap-2">
              {staff.role === "owner" && <Link href={`/admin/gimnasios/${g.id}`} className="primary">Configurar sucursal</Link>}
              <Link href={`/admin/socios?gym=${g.id}`} className="secondary">
                Ver socios
              </Link>
              {g.pending_verification > 0 && (
                <Link href={`/admin/verificaciones?gym=${g.id}`} className="secondary">
                  Ver pendientes
                </Link>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="panel !p-4">
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-1 text-3xl font-bold tabular-nums">{value}</dd>
    </div>
  );
}
