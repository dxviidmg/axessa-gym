"use client";

import { useEffect, useState } from "react";
import type { MemberPaymentStatus } from "@/lib/api/types";
import { type StaffMember, useStaffApi } from "../../staff-api";
import { normalize } from "./members-list";
import { SearchField, StatusBadge, type Tone } from "../../ui";

// Estado de pago (no de identidad). Pendiente = atención; fallido = error, sin implicar suspensión
// (rige la gracia del servidor); sin información = neutral, nunca pagado.
const PAYMENT_TONE: Record<MemberPaymentStatus["status"], Tone> = { current: "success", pending: "warning", failed: "error", unknown: "neutral" };
const labels: Record<MemberPaymentStatus["status"], string> = {
  current: "Al corriente", pending: "Pago pendiente", failed: "Pago fallido", unknown: "Sin información",
};

export default function MemberPayments({ gymId }: { gymId: number }) {
  const api = useStaffApi();
  const [data, setData] = useState<{ members: StaffMember[]; payments: MemberPaymentStatus[] } | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  useEffect(() => {
    let active = true;
    Promise.all([
      api<StaffMember[]>(`staff/gyms/${gymId}/members/`),
      api<MemberPaymentStatus[]>(`staff/gyms/${gymId}/member-payment-statuses/`),
    ]).then(([members, payments]) => {
      if (!members.res.ok || !payments.res.ok || !members.body || !payments.body) throw new Error();
      if (active) setData({ members: members.body, payments: payments.body });
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [api, gymId, attempt]);
  const statuses = new Map(data?.payments.map(p => [p.member_id, p.status]));
  const rows = data?.members.filter(m => {
    const status = statuses.get(m.member_id) ?? "unknown";
    return (filter === "all" || filter === status) && normalize(`${m.name} ${m.email} ${m.member_id}`).includes(normalize(query.trim()));
  });
  return <section className="grid min-w-0 max-w-3xl gap-5">
    <header><h2 className="text-xl font-bold mb-2">Estado de pagos</h2><p className="muted">Consulta el estado de pago de cada socio. No incluye movimientos ni ingresos del gimnasio.</p></header>
    <p className="notice">Un pago pendiente o fallido no confirma que el acceso esté suspendido. Puede seguir vigente el periodo de gracia.</p>
    <SearchField id="payment-search" label="Buscar socio" value={query} onChange={setQuery} placeholder="Nombre, correo o número de socio" />
    <div className="grid gap-2"><label className="label" htmlFor="payment-filter">Estado de pago</label><select id="payment-filter" className="input" value={filter} onChange={e => setFilter(e.target.value)}><option value="all">Todos</option>{Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></div>
    {error ? <div role="alert" className="notice">No pudimos consultar los estados de pago. No los consideres pagados ni vencidos.<button className="secondary mt-3" onClick={() => { setError(false); setData(null); setAttempt(n => n + 1); }}>Reintentar</button></div> : !data ? <p role="status">Consultando estados de pago…</p> : <>
      {!rows?.length && <p className="notice">{data.members.length ? "Ningún socio coincide con los filtros." : "Esta sucursal todavía no tiene socios."}</p>}
      <ul className="grid gap-2" aria-live="polite">{rows?.map(m => <li className="card flex min-w-0 flex-wrap items-center justify-between gap-3" key={m.member_id}><div className="min-w-0"><p className="font-bold break-words">{m.name || m.email}</p><p className="caption">Socio B-{m.member_id}</p></div><StatusBadge tone={PAYMENT_TONE[statuses.get(m.member_id) ?? "unknown"]}>{labels[statuses.get(m.member_id) ?? "unknown"]}</StatusBadge></li>)}</ul>
    </>}
  </section>;
}
