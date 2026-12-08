"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, UserPlus } from "lucide-react";

import type { ClassSettings, LegalDocument, MemberPaymentStatus, Plan, StaffGym } from "@/lib/api/types";
import { isConfigured } from "@/lib/class-settings";
import { demoRows } from "@/lib/demo-data";
import { branchHref } from "@/lib/navigation";
import type { Role } from "@/lib/staff";
import { usePrototype, type DemoRow } from "../../../prototype-store";
import { type StaffMember, useStaffApi } from "../../../staff-api";
import { normalize } from "../../socios/members-list";
import { SearchField, StatusBadge, toneOf, type Tone } from "../../../ui";

// Inicio de una sucursal activa por rol (docs/12 §7.4). Lo de hoy primero y alertas arriba; cada
// número lleva a la lista que lo explica. Cada indicador dice de dónde sale:
// - sin etiqueta: viene de la API (o de su contrato propuesto, simulado con los mocks);
// - "Vista previa": pantalla sin API todavía, con datos de ejemplo de los mocks;
// - "Pendiente de integración": no hay de dónde sacarlo aún (no se inventa un número).

type Source = "api" | "preview" | "pending";

function useJson<T>(path: string | null) {
  const api = useStaffApi();
  const [state, setState] = useState<{ path: string | null; data: T | null; failed: boolean }>({ path: null, data: null, failed: false });
  useEffect(() => {
    if (!path) return;
    let active = true;
    api<T>(path)
      .then(({ res, body }) => active && setState({ path, data: res.ok ? body : null, failed: !res.ok }))
      .catch(() => active && setState({ path, data: null, failed: true }));
    return () => {
      active = false;
    };
  }, [api, path]);
  return state.path === path ? state : { path, data: null, failed: false };
}

// Filas de una pantalla en vista previa: lo cambiado en esta sesión o los ejemplos de los mocks.
function usePreview(moduleId: string, gymId: number): DemoRow[] | null {
  const store = usePrototype();
  return store.rows[`${gymId}:${moduleId}`] ?? demoRows(moduleId, String(gymId));
}

const pad = (n: number) => String(n).padStart(2, "0");
const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const mxn = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(n);

export default function BranchDashboard({ gym, role }: { gym: StaffGym; role: Role }) {
  const money = role === "owner" || role === "manager";
  const members = useJson<StaffMember[]>(`staff/gyms/${gym.id}/members/`);
  const payments = useJson<MemberPaymentStatus[]>(money ? `staff/gyms/${gym.id}/member-payment-statuses/` : null);
  const plans = useJson<Plan[]>(money ? `staff/gyms/${gym.id}/plans/` : null);
  const legal = useJson<LegalDocument[]>(role === "owner" ? `staff/gyms/${gym.id}/legal-documents/` : null);
  const classSettings = useJson<ClassSettings>(money ? `staff/gyms/${gym.id}/class-settings/` : null);
  const charges = usePreview("cobranza", gym.id);
  const accesses = usePreview("accesos", gym.id);
  const sessions = usePreview("clases", gym.id);

  const today = todayKey();
  const list = members.data ?? [];
  const pending = list.filter((m) => m.verification_status === "pending");
  const verified = list.filter((m) => m.verification_status === "verified").length;
  const month = today.slice(0, 7);
  const newThisMonth = list.filter((m) => m.created_at?.startsWith(month)).length;
  const pay = (status: MemberPaymentStatus["status"]) => (payments.data ?? []).filter((p) => p.status === status).length;
  const todaysAccesses = (accesses ?? []).filter((a) => !a.date || a.date.startsWith(today));
  const rejected = todaysAccesses.filter((a) => a.status === "Rechazado");
  const todaysClasses = (sessions ?? []).filter((s) => s.start?.startsWith(today) && s.status !== "cancelled");
  const sum = (status: string) => (charges ?? []).filter((c) => c.status === status).reduce((t, c) => t + (Number(c.amount) || 0), 0);

  const alerts = useMemo(() => {
    // tone: gravedad de la alerta (docs/16 §5). No todo aviso es amarillo.
    const out: { text: string; href: string; source?: Source; tone?: Tone }[] = [];
    // Recepción ve las primeras visitas en su propia lista: no se repite el contador en Atención (doc 15 §9).
    if (pending.length && role !== "receptionist") out.push({ text: `${pending.length} ${pending.length === 1 ? "socio espera" : "socios esperan"} validar su identidad`, tone: "warning", href: branchHref(gym.id, "socios", "por-verificar") });
    if (money && payments.data && pay("failed")) out.push({ text: `${pay("failed")} socios con pago fallido`, tone: "error", href: branchHref(gym.id, "socios", "pagos") });
    if (role === "owner") {
      for (const doc of legal.data ?? []) {
        if (doc.draft) out.push({ text: `Borrador sin publicar: ${doc.title}`, tone: "info", href: branchHref(gym.id, "documentos") });
        if (doc.reacceptance?.pending) out.push({ text: `${doc.reacceptance.pending} socios aún no aceptan la nueva versión de ${doc.title}`, tone: "warning", href: branchHref(gym.id, "documentos") });
      }
      for (const plan of plans.data ?? []) {
        if (plan.scheduled_price_change && !plan.scheduled_price_change.contract_version)
          out.push({ text: `Cambio de precio de ${plan.name} sin contrato preparado`, tone: "warning", href: branchHref(gym.id, "planes") });
        if (plan.max_members && plan.enrolled_count >= plan.max_members) out.push({ text: `${plan.name} llegó a su cupo máximo`, tone: "info", href: branchHref(gym.id, "planes") });
      }
      out.push({ text: "Pagos con Stripe: conexión pendiente de decisión (D-51)", href: "/admin/organizacion/pagos", source: "pending", tone: "neutral" });
    }
    if (money && classSettings.data && !isConfigured(classSettings.data))
      out.push({
        text: role === "owner" ? "Faltan los tiempos de reserva: tus socios aún no pueden reservar clases" : "Faltan los tiempos de reserva de clases (los configura el propietario)",
        href: branchHref(gym.id, role === "owner" ? "salones" : "clases", role === "owner" ? "reservas" : undefined),
      });
    return out;
    // pay depende de payments.data
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending.length, payments.data, legal.data, plans.data, classSettings.data, role, money, gym.id]);

  const loading = !members.data && !members.failed;

  return (
    <div className="grid gap-6">
      {role === "receptionist" && <ReceptionActions gymId={gym.id} members={list} />}

      {alerts.length > 0 && (
        <section aria-labelledby="alerts-title" className="grid gap-2">
          <h2 id="alerts-title" className="eyebrow">Atención</h2>
          <ul className="grid gap-2">
            {alerts.map((a) => (
              <li key={a.text}>
                <Link href={a.href} className={`notice status-${a.tone ?? "warning"} flex items-center justify-between gap-3`}>
                  <span className="flex items-center gap-3">
                    <AlertTriangle size={18} aria-hidden />
                    {a.text}
                  </span>
                  {a.source ? <SourceTag source={a.source} /> : <ArrowRight size={16} aria-hidden />}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="today-title" className="grid gap-3">
        <h2 id="today-title" className="eyebrow">Hoy</h2>
        {members.failed && <p role="alert" className="notice">No pudimos cargar los socios de la sucursal.</p>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {role !== "receptionist" && <Metric label="Socios validados" value={loading ? "…" : verified} href={branchHref(gym.id, "socios")} source="api" />}
          {role === "owner" && <Metric label="Altas del mes" value={loading ? "…" : newThisMonth} href={branchHref(gym.id, "socios")} source="api" note="Por fecha de registro. Las bajas aún no tienen API." />}
          {role !== "receptionist" && <Metric label="Por verificar" value={loading ? "…" : pending.length} href={branchHref(gym.id, "socios", "por-verificar")} source="api" />}
          {money && (
            <Metric
              label="Pagos de socios"
              value={payments.data ? `${pay("current")} al corriente` : payments.failed ? "Sin datos" : "…"}
              note={payments.data ? `${pay("pending")} pendientes · ${pay("failed")} fallidos · ${pay("unknown")} sin información` : "Contrato propuesto: member-payment-statuses."}
              href={branchHref(gym.id, "socios", "pagos")}
              source={payments.failed ? "pending" : "api"}
            />
          )}
          {money &&
            (charges ? (
              <Metric label="Cobrado del periodo" value={mxn(sum("paid"))} note={`Esperando banco ${mxn(sum("requires_action"))} · fallido ${mxn(sum("failed"))}`} href={branchHref(gym.id, "estado-de-cuenta")} source="preview" />
            ) : (
              <Metric label="Cobrado del periodo" value="—" href={branchHref(gym.id, "estado-de-cuenta")} source="pending" note="Requiere el motor de cobros y Stripe." />
            ))}
          {accesses ? (
            <Metric label="Accesos de hoy" value={todaysAccesses.length} note={`${rejected.length} rechazados`} href={branchHref(gym.id, "bitacora")} source="preview" />
          ) : (
            <Metric label="Accesos de hoy" value="—" href={branchHref(gym.id, "bitacora")} source="pending" note="Requiere la bitácora del gateway." />
          )}
          {role !== "owner" &&
            (sessions ? (
              <Metric label="Clases de hoy" value={todaysClasses.length} note={todaysClasses.map((s) => `${s.start.slice(11)} ${s.activity}`).join(" · ") || "Sin clases hoy"} href={branchHref(gym.id, "clases")} source="preview" />
            ) : (
              <Metric label="Clases de hoy" value="—" href={branchHref(gym.id, "clases")} source="pending" />
            ))}
        </div>
      </section>

      {role === "receptionist" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section aria-labelledby="first-title" className="grid gap-2">
            <h2 id="first-title" className="eyebrow">Primeras visitas{pending.length ? ` (${pending.length})` : ""}</h2>
            {!pending.length ? (
              <p className="muted">{loading ? "Cargando…" : "Nadie espera validar su identidad."}</p>
            ) : (
              <ul className="grid gap-2">
                {pending.slice(0, 5).map((m) => (
                  <li key={m.member_id} className="panel flex flex-wrap items-center justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{m.name}</span>
                      <span className="caption">B-{m.member_id}</span>
                    </span>
                    <Link className="primary" href={`/admin/socios/${m.member_id}/validar`}>Validar identidad</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="recent-title" className="grid gap-2">
            <div className="flex items-center justify-between gap-2">
              <h2 id="recent-title" className="eyebrow">Problemas de acceso hoy</h2>
              <SourceTag source={accesses ? "preview" : "pending"} />
            </div>
            {!accesses ? (
              <p className="muted">La bitácora de accesos aún no tiene API.</p>
            ) : (
              <ul className="grid gap-2">
                {!rejected.length && <li className="muted">Sin entradas rechazadas hoy.</li>}
                {rejected.slice(0, 6).map((a, i) => (
                  <li key={i} className="panel flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{a.name}</span>
                      <span className="caption">{a.date?.slice(11)} · {a.point}{a.reason ? ` · ${a.reason}` : ""}</span>
                    </span>
                    <StatusBadge tone={toneOf(a.status)}>{a.status}</StatusBadge>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {role !== "receptionist" && (
        <section aria-labelledby="quick-title" className="grid gap-2">
          <h2 id="quick-title" className="eyebrow">Accesos rápidos</h2>
          <div className="flex flex-wrap gap-2">
            {/* DUP-05: el texto coincide con el destino (el listado de planes). */}
            {role === "owner" && <Link className="secondary" href={branchHref(gym.id, "planes")}>Ver planes</Link>}
            {role === "manager" && <Link className="secondary" href={branchHref(gym.id, "clases")}>Clases</Link>}
            <Link className="secondary" href={branchHref(gym.id, "estado-de-cuenta")}>Estado de cuenta</Link>
            <Link className="secondary" href={branchHref(gym.id, "reportes")}>Reportes</Link>
          </div>
        </section>
      )}
    </div>
  );
}

// Recepción: botones grandes y búsqueda inmediata (sin montos ni totales de la sucursal, §7.3).
function ReceptionActions({ gymId, members }: { gymId: number; members: StaffMember[] }) {
  const [query, setQuery] = useState("");
  const q = normalize(query.trim());
  const results = q ? members.filter((m) => normalize(`${m.name} ${m.email} ${m.phone} ${m.member_id}`).includes(q)).slice(0, 6) : [];
  return (
    <section className="grid gap-4" aria-label="Acciones de mostrador">
      {/* DUP-03 (doc 15): una sola acción mientras no exista un flujo propio de venta de pases. */}
      <Link href={branchHref(gymId, "socios", "alta")} className="primary min-h-14 w-full justify-center text-base sm:w-fit">
        <UserPlus size={20} aria-hidden />
        Nueva inscripción
      </Link>
      <div className="panel grid gap-3">
        <SearchField id="quick-search" label="Buscar socio" value={query} onChange={setQuery} placeholder="Nombre, correo, teléfono o número" />
        {q && (
          <ul className="grid gap-1" aria-live="polite">
            {results.length ? (
              results.map((m) => (
                <li key={m.member_id}>
                  <Link className="row" href={`/admin/socios/${m.member_id}`}>
                    <span className="min-w-0 truncate font-semibold">{m.name}</span>
                    <span className="caption">B-{m.member_id} · {m.verification_status === "pending" ? "Primera visita pendiente" : m.verification_status === "rejected" ? "Rechazado" : "Validado"}</span>
                  </Link>
                </li>
              ))
            ) : (
              <li className="muted">Sin coincidencias.</li>
            )}
          </ul>
        )}
        <p className="caption">El pase de día es un plan de pago único de 1 día y 1 visita: se vende con «Nueva inscripción».</p>
      </div>
    </section>
  );
}

function Metric({ label, value, note, href, source }: { label: string; value: string | number; note?: string; href: string; source: Source }) {
  return (
    <Link href={href} className="panel grid gap-1">
      <span className="flex flex-wrap items-center justify-between gap-2">
        <span className="eyebrow">{label}</span>
        {source !== "api" && <SourceTag source={source} />}
      </span>
      <span className="text-3xl font-bold tabular-nums">{value}</span>
      {note && <span className="caption">{note}</span>}
    </Link>
  );
}

function SourceTag({ source }: { source: Source }) {
  if (source === "api") return null;
  return (
    <span className={`badge ${source === "preview" ? "status-info" : "status-neutral"}`} title={source === "preview" ? "Pantalla sin API todavía: datos de ejemplo" : "Aún no existe de dónde obtener este dato"}>
      {source === "preview" ? "Vista previa" : "Pendiente de integración"}
    </span>
  );
}
