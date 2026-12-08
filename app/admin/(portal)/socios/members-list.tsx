"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { type StaffMember, useStaffApi } from "../../staff-api";
import { useStaff } from "../shell";
import { rememberDirectory } from "../branches";
import { SearchField, StatusBadge } from "../../ui";

type Filter = "all" | "pending" | "verified" | "rejected";

// Filtro del directorio (doc 15, DUP-01): un selector con etiqueta, no botones que se confundan con pestañas.
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Todos los estados" },
  { key: "pending", label: "Pendiente de validar" },
  { key: "verified", label: "Validado" },
  { key: "rejected", label: "Rechazado" },
];

export const normalize = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

// `gymId`: la sucursal del contexto (/admin/s/{id}/…). Sin él se elige aquí (rutas anteriores).
export default function MembersList({ gymId: fixed }: { gymId?: number } = {}) {
  const { staff } = useStaff();
  const api = useStaffApi();
  const requested = Number(useSearchParams().get("gym"));
  const [gymId, setGymId] = useState(
    fixed ?? staff.gyms.find((g) => g.id === requested)?.id ?? staff.gyms[0]?.id,
  );
  const [members, setMembers] = useState<StaffMember[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // ?estado=pending|verified|rejected abre la lista ya filtrada (p. ej. "Ver pendientes").
  const params = useSearchParams();
  const initialFilter = params.get("estado");
  const [filter, setFilterState] = useState<Filter>(FILTERS.some((f) => f.key === initialFilter) ? (initialFilter as Filter) : "all");
  const [query, setQueryState] = useState(params.get("q") ?? "");
  const router = useRouter();
  const pathname = usePathname();
  // NAV-04 (doc 15): búsqueda y filtro viven en la URL; así se conservan al volver de una ficha,
  // al recargar o al cambiar de sucursal (el filtro), sin depender del estado de la pantalla.
  const directoryUrl = (f: Filter, q: string) => {
    const next = new URLSearchParams();
    if (f !== "all") next.set("estado", f);
    if (q.trim()) next.set("q", q.trim());
    return `${pathname}${next.size ? `?${next}` : ""}`;
  };
  const setFilter = (f: Filter) => {
    setFilterState(f);
    if (fixed) router.replace(directoryUrl(f, query), { scroll: false });
  };
  const setQuery = (q: string) => {
    setQueryState(q);
    if (fixed) router.replace(directoryUrl(filter, q), { scroll: false });
  };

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

      <SearchField id="search" label="Buscar socio" value={query} onChange={setQuery} placeholder="Nombre, correo, teléfono o número" />

      <div className="grid gap-2">
        <label htmlFor="identity-filter" className="label">
          Estado de identidad
        </label>
        <select id="identity-filter" className="input" value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
          {FILTERS.map(({ key, label }) => (
            <option key={key} value={key}>
              {label}
              {members ? ` (${count(key)})` : ""}
            </option>
          ))}
        </select>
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
            <Link href={`/admin/socios/${m.member_id}`} className="row" onClick={() => rememberDirectory(directoryUrl(filter, query))}>
              <span className="min-w-0">
                <span className="block truncate font-bold">{m.name || m.email}</span>
                <span className="caption block truncate">
                  B-{m.member_id} · {m.email}
                </span>
              </span>
              {/* Estado de identidad (no de pago): verde validado, ámbar pendiente, rojo rechazado. */}
              {m.verification_status === "verified" ? (
                <StatusBadge tone="success">Identidad validada</StatusBadge>
              ) : m.verification_status === "rejected" ? (
                <StatusBadge tone="error">Rechazado</StatusBadge>
              ) : (
                <StatusBadge tone="warning">Por validar</StatusBadge>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
