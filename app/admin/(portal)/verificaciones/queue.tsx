"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Clock } from "lucide-react";

import { canCapture } from "@/lib/staff";
import { type StaffMember, useStaffApi } from "../../staff-api";
import { useStaff } from "../shell";

const REFRESH_MS = 30_000;

const waiting = (iso: string | undefined, now: number) => {
  if (!iso) return "";
  const minutes = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "Llegó hace un momento";
  if (minutes < 60) return `Espera ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `Espera ${hours} h` : `Espera ${Math.floor(hours / 24)} d`;
};

// `gymId`: la sucursal del contexto (/admin/s/{id}/…). Sin él se elige aquí (rutas anteriores).
export default function Queue({ gymId: fixed }: { gymId?: number } = {}) {
  const { staff } = useStaff();
  const api = useStaffApi();
  const requested = Number(useSearchParams().get("gym"));
  const [gymId, setGymId] = useState(
    fixed ?? staff.gyms.find((g) => g.id === requested)?.id ?? staff.gyms[0]?.id,
  );
  const [members, setMembers] = useState<StaffMember[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    if (gymId === undefined) return;
    try {
      const { res, body } = await api<StaffMember[]>(
        `staff/gyms/${gymId}/members/?verification=pending`,
      );
      if (!res.ok || !body) throw new Error();
      setMembers(body);
      setError(null);
      setNow(Date.now());
    } catch {
      setError("No pudimos actualizar la cola. Intenta de nuevo.");
    }
  }, [gymId, api]);

  useEffect(() => {
    setMembers(null);
    void load();
    // La cola se actualiza sola mientras la pantalla esta abierta.
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, [load]);

  if (gymId === undefined)
    return <p className="notice">Tu usuario no tiene un gimnasio asignado.</p>;

  return (
    <div className="grid max-w-3xl gap-5">
      {!fixed && staff.gyms.length > 1 && (
        <div className="grid gap-2">
          <label htmlFor="gym" className="label">
            Gimnasio
          </label>
          <select
            id="gym"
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

      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow" aria-live="polite">
          {members ? `${members.length} por validar` : "Cargando…"}
        </p>
        <button type="button" className="quiet" onClick={() => void load()}>
          Actualizar
        </button>
      </div>

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {members?.length === 0 && <p className="notice">No hay verificaciones pendientes.</p>}

      <ul className="grid gap-2">
        {members?.map((m) => (
          <li key={m.member_id} className="row queue-row">
            <span className="min-w-0">
              <span className="queue-name block font-bold">{m.name || m.email}</span>
              <span className="caption flex items-center gap-1.5">
                <Clock size={14} aria-hidden />
                {waiting(m.created_at, now)}
                {m.documents.length > 0 && ` · ${m.documents.length} documento(s) capturado(s)`}
              </span>
            </span>
            <span className="flex shrink-0 flex-wrap gap-2">
              <Link href={`/admin/socios/${m.member_id}`} className="quiet" aria-label={`Ver ficha de ${m.name || m.email}`}>
                Ver ficha
              </Link>
              {canCapture(staff.role) && (
                <Link href={`/admin/socios/${m.member_id}/validar`} className="primary" aria-label={`Validar identidad de ${m.name || m.email}`}>
                  Validar identidad
                </Link>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
