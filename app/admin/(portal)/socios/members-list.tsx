"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock, XCircle } from "lucide-react";

import { type StaffMember, useStaffApi } from "../../staff-api";
import { useStaff } from "../shell";

type Filter = "all" | "pending" | "verified" | "rejected";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Todos" },
  { key: "pending", label: "Primera visita pendiente" },
  { key: "verified", label: "Validados" },
  { key: "rejected", label: "Rechazados" },
];

export const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export default function MembersList() {
  const { staff } = useStaff();
  const api = useStaffApi();
  const requested = Number(useSearchParams().get("gym"));
  const [gymId, setGymId] = useState(
    staff.gyms.find((g) => g.id === requested)?.id ?? staff.gyms[0]?.id,
  );
  const [members, setMembers] = useState<StaffMember[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (gymId === undefined) return;
    let current = true;
    setMembers(null);
    setError(null);
    api<StaffMember[]>(`staff/gyms/${gymId}/members/`)
      .then(({ res, body }) => {
        if (!current) return;
        if (!res.ok || !body) throw new Error();
        setMembers(body);
      })
      .catch(() => current && setError("No pudimos cargar los socios. Intenta de nuevo."));
    return () => {
      current = false;
    };
  }, [gymId, api]);

  const visible = useMemo(() => {
    const q = normalize(query.trim());
    return (members ?? []).filter(
      (m) =>
        (filter === "all" || m.verification_status === filter) &&
        (!q || normalize(`${m.name} ${m.email} ${m.phone} ${m.member_id}`).includes(q)),
    );
  }, [members, filter, query]);

  const count = (f: Filter) =>
    (members ?? []).filter((m) => f === "all" || m.verification_status === f).length;

  if (gymId === undefined)
    return (
      <p className="notice">Tu usuario no tiene un gimnasio asignado. Pide ayuda al administrador.</p>
    );

  return (
    <div className="grid max-w-3xl gap-5">
      {staff.gyms.length > 1 && (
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

      <div className="grid gap-2">
        <label htmlFor="search" className="label">
          Buscar socio
        </label>
        <input
          id="search"
          type="search"
          className="input"
          placeholder="Nombre, correo, teléfono o número"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por estado">
        {FILTERS.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            className={filter === key ? "primary" : "secondary"}
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
          >
            {label}
            {members && <span className="tabular-nums">({count(key)})</span>}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!members && !error && <p className="text-neutral-400">Cargando…</p>}
      {members && visible.length === 0 && (
        <p className="notice">
          {members.length === 0
            ? "Este gimnasio todavía no tiene socios."
            : "Ningún socio coincide con tu búsqueda."}
        </p>
      )}

      <ul className="grid gap-2" aria-live="polite">
        {visible.map((m) => (
          <li key={m.member_id}>
            <Link href={`/admin/socios/${m.member_id}`} className="row">
              <span className="min-w-0">
                <span className="block truncate font-bold">{m.name || m.email}</span>
                <span className="caption block truncate">
                  B-{m.member_id} · {m.email}
                </span>
              </span>
              {m.verification_status === "verified" ? (
                <span className="badge">
                  <CheckCircle2 size={14} aria-hidden /> Validado
                </span>
              ) : m.verification_status === "rejected" ? (
                <span className="badge">
                  <XCircle size={14} aria-hidden /> Rechazado
                </span>
              ) : (
                <span className="badge">
                  <Clock size={14} aria-hidden /> Pendiente
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
