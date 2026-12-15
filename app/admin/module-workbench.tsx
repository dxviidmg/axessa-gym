"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Plus, ArrowLeft, Download, ShieldCheck } from "lucide-react";
import { demoRows } from "@/lib/demo-data";
import { LIVE_READERS, type LiveContext, type LiveRow } from "@/lib/live-rows";
import { useStaffApi } from "./staff-api";
import { SearchField, StatusBadge, toneOf } from "./ui";
import { ADMIN_MODULES, validateModule, type Module } from "@/lib/admin-modules";
import type { Role } from "@/lib/staff";
import { usePrototype, type DemoRow } from "./prototype-store";
import AssistedEnrollment from "./(portal)/socios/enrollment";

// nested: la pantalla ya tiene su título (h1), así que el del módulo es un h2.
export default function ModuleWorkbench({ moduleId, role, gymId, startCreating = false, nested = false }: { moduleId: string; role: Role; gymId: string; startCreating?: boolean; nested?: boolean }) {
  const definition = ADMIN_MODULES.find(item => item.id === moduleId);
  if (!definition || !definition.roles.includes(role)) return <p className="notice">Este módulo no está disponible para tu rol.</p>;
  return <Workbench key={`${moduleId}:${gymId}`} module={definition} role={role} gymId={gymId} startCreating={startCreating && definition.editors.includes(role)} nested={nested} />;
}

function Workbench({ module, role, gymId, startCreating, nested }: { module: Module; role: Role; gymId: string; startCreating: boolean; nested: boolean }) {
  const store = usePrototype();
  const scope = `${gymId}:${module.id}`;
  // Con mocks, los datos de ejemplo dependen del modo y del estado de la sucursal (mocks/world.ts).
  const seeded = demoRows(module.id, gymId);
  // Módulos de solo lectura: sin mocks leen del backend real.
  const reader = seeded === null ? LIVE_READERS[module.id] : undefined;
  const api = useStaffApi();
  const [live, setLive] = useState<{ rows: LiveRow[] | null; error: string }>({ rows: null, error: "" });
  const [attempt, setAttempt] = useState(0);
  const [ctx, setCtx] = useState<LiveContext>({ plans: [], areas: [] });
  useEffect(() => {
    if (!reader) return;
    let current = true;
    (async () => {
      const list = async (needed: "plans" | "areas") => {
        if (!reader.needs?.includes(needed)) return [];
        const got = await api<{ id: number; name: string }[]>(needed === "plans" ? `staff/gyms/${gymId}/plans/` : `staff/gyms/${gymId}/access-areas/`);
        return got.res.ok && Array.isArray(got.body) ? got.body.map((p) => ({ id: p.id, name: p.name })) : [];
      };
      const context: LiveContext = { plans: await list("plans"), areas: await list("areas") };
      if (current) setCtx(context);
      return { context, ...(await api<unknown & { message?: string }>(reader.path(gymId))) };
    })().then(({ res, body, context }) => {
      if (!current) return;
      if (res.ok && body) setLive({ rows: reader.rows(body, context), error: "" });
      else setLive({ rows: null, error: (body as { message?: string } | null)?.message ?? "No pudimos consultar los datos." });
    }).catch(() => current && setLive({ rows: null, error: "No pudimos consultar los datos. Revisa tu conexión." }));
    return () => { current = false; };
  }, [api, reader, gymId, attempt]);
  const rows = reader ? live.rows ?? [] : module.id === "auditoria" ? [...store.audit.filter(row => row.scope.startsWith(`${gymId}:`)), ...(seeded ?? [])] : store.rows[scope] ?? seeded ?? module.rows ?? [];
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  // ?nuevo=1 abre directo el formulario (por ejemplo, desde "Antes de programar clases").
  const defaults = () => Object.fromEntries(module.fields.filter(field => field.default).map(field => [field.key, field.default!]));
  const [creating, setCreating] = useState(startCreating);
  const [draft, setDraft] = useState<DemoRow>(startCreating ? defaults() : {});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [detail, setDetail] = useState<DemoRow | null>(null);
  const [remoteState, setRemoteState] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [cancelScope, setCancelScope] = useState("Solo esta sesión");
  const [cancelReason, setCancelReason] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const canEdit = module.editors.includes(role);
  const formOpen = creating || editing !== null;
  const shown = rows.filter(row => Object.values(row).join(" ").toLowerCase().includes(query.toLowerCase()) && (!filter || Object.values(row).includes(filter)));
  const focusTitle = () => requestAnimationFrame(() => heading.current?.focus());
  const start = (row?: DemoRow, index?: number) => { setDraft(row ? { ...row, reason: "" } : defaults()); setEditing(index ?? null); setCreating(!row); setError(""); setMessage(""); setDetail(null); focusTitle(); };
  const finish = (event: FormEvent) => {
    event.preventDefault();
    const validation = validateModule(module.id, draft, rows.filter((_, index) => index !== editing));
    if (validation) { setError(validation); return; }
    const clean = { ...draft };
    for (const field of module.fields) if (field.when && draft[field.when[0]] !== field.when[1]) delete clean[field.key];
    if (reader?.write) { void save(clean); return; }
    if (module.id === "accesos") {
      setRemoteState("waiting"); setDetail(clean); setCreating(false); setEditing(null); return;
    }
    const saved = { ...clean, name: clean.name || module.title, status: clean.status || "Borrador de demostración" };
    const next = editing !== null ? rows.map((row, index) => index === editing ? saved : row) : [...rows, saved];
    store.setRows(scope, next); store.log(scope, `${editing !== null ? "Editar" : "Crear"} ${module.title}`, clean.reason || "Vista previa de configuración");
    setCreating(false); setEditing(null); setMessage("Cambios aplicados solo a la demostración. No se enviaron al servidor."); focusTitle();
  };
  // Alta o edición contra el backend real; el servidor valida de nuevo y su mensaje manda.
  const save = async (clean: DemoRow) => {
    const body = reader!.write!.toBody(clean, ctx);
    if (typeof body === "string") { setError(body); return; }
    const id = editing !== null ? rows[editing]?.id : undefined;
    const path = id ? `${reader!.path(gymId)}${id}/` : reader!.path(gymId);
    setSaving(true);
    try {
      const { res, body: result } = await api<{ message?: string; detail?: { fields?: Record<string, string[]> } }>(path, { method: id ? "PUT" : "POST", body: JSON.stringify(body) });
      if (!res.ok) {
        const fields = Object.values(result?.detail?.fields ?? {}).flat();
        setError([result?.message ?? "No pudimos guardar.", ...fields].join(" "));
        return;
      }
      setCreating(false); setEditing(null); setError(""); setMessage("Cambios guardados."); setAttempt(n => n + 1); focusTitle();
    } catch { setError("No pudimos guardar. Revisa tu conexión."); } finally { setSaving(false); }
  };
  const cancelRow = async (row: DemoRow) => {
    setSaving(true); setConfirming(null);
    try {
      const { res, body } = await api<{ message?: string }>(reader!.cancel!.path(gymId, row.id));
      if (!res.ok) { setError(body?.message ?? "No pudimos cancelar."); return; }
      setError(""); setMessage("Cierre cancelado."); setAttempt(n => n + 1);
    } catch { setError("No pudimos cancelar. Revisa tu conexión."); } finally { setSaving(false); }
  };
  const exportCsv = () => {
    const keys = [...new Set(shown.flatMap(row => Object.keys(row)))];
    const cell = (value: string) => `"${(/^[=+@\-]/.test(value) ? "'" + value : value).replaceAll('"', '""')}"`;
    const csv = [keys, ...shown.map(row => keys.map(key => row[key] ?? ""))].map(row => row.map(cell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `${reader ? "" : "DEMO-"}${module.id}.csv`; anchor.click(); URL.revokeObjectURL(url);
  };
  return <div className="max-w-6xl">
    <p className="eyebrow mb-2">{module.group} · {gymId === "platform" ? "Axessa" : "Sucursal seleccionada"}</p>
    <div className="flex flex-wrap justify-between gap-4 mb-4"><div>{nested ? <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold mb-3">{module.title}</h2> : <h1 ref={heading} tabIndex={-1} className="title mb-3">{module.title}</h1>}<p className="muted max-w-2xl">{module.description}</p></div>
      {/* DUP-04: sin registros, la única acción de crear es la del estado vacío. */}
      {canEdit && !formOpen && module.id !== "recepcion" && !(module.empty && !rows.length) && <button className="primary self-start" onClick={() => start()}><Plus size={18} />{module.action}</button>}
    </div>
    {reader && live.error && <div role="alert" className="notice mb-6">{live.error}<button className="quiet ml-3" onClick={() => { setLive({ rows: null, error: "" }); setAttempt(n => n + 1); }}>Reintentar</button></div>}
    {reader && !live.rows && !live.error && <p role="status" className="caption mb-6">Consultando…</p>}
    {reader?.note && <p className="caption mb-6">{reader.note}</p>}
    {!reader && <p className="notice mb-6"><strong>Modo demostración.</strong> Datos de ejemplo y cambios en memoria. No modifica tu gimnasio, envía mensajes, cobra ni abre puertas. Al recargar se restablece.</p>}
    {module.note && <p className="caption mb-6">{module.note}</p>}
    {message && <p role="status" className="notice mb-5">{message}</p>}
    {!formOpen && error && <p role="alert" className="error mb-5">{error}</p>}
    {module.id === "recepcion" ? <AssistedEnrollment gymId={gymId} /> : formOpen ? <form className="panel" onSubmit={finish}>
      <button type="button" className="quiet gap-2 mb-5" onClick={() => { setCreating(false); setEditing(null); }}><ArrowLeft size={16} />Cancelar edición</button>
      <h2 className="font-display text-2xl mb-6">{editing !== null ? "Editar" : module.action}{reader ? "" : " · Vista previa"}</h2>
      <div className="grid gap-5 md:grid-cols-2">{module.fields.filter(field => !field.when || draft[field.when[0]] === field.when[1]).map(field => <label key={field.key} className={`label ${field.type === "textarea" ? "md:col-span-2" : ""}`}>
        {field.label}{field.required ? " *" : " (opcional)"}
        {field.type === "select" ? <select required={field.required} className="input mt-2" value={draft[field.key] ?? ""} onChange={event => setDraft({ ...draft, [field.key]: event.target.value })}><option value="">Selecciona una opción</option>{field.options?.map(option => <option key={option}>{option}</option>)}</select>
          : field.type === "textarea" ? <textarea required={field.required} className="input mt-2 min-h-28" value={draft[field.key] ?? ""} onChange={event => setDraft({ ...draft, [field.key]: event.target.value })} />
          : <input required={field.required} className="input mt-2" type={field.type ?? "text"} min={field.min} max={field.max} step={field.key === "amount" || field.key === "penalty_value" || field.key === "percent" ? "0.01" : undefined} value={draft[field.key] ?? ""} onChange={event => setDraft({ ...draft, [field.key]: event.target.value })} />}
        {field.hint && <span className="caption block mt-2 font-normal">{field.hint}</span>}
      </label>)}</div>
      {error && <p role="alert" className="error mt-5">{error}</p>}
      <button type="submit" className="primary mt-6" disabled={saving}>{module.id === "accesos" ? "Simular solicitud" : reader?.write ? (saving ? "Guardando…" : "Guardar") : "Aplicar a la demostración"}</button>
    </form> : <>
      {module.id === "stripe" && <section className="panel mb-6"><ShieldCheck size={28} /><h2 className="font-display text-2xl mt-3">Cuenta de la organización</h2><p className="muted my-3">Estado no consultado. No se presume que Stripe esté conectado.</p><button className="secondary" disabled>Stripe Connect · pendiente de decisión</button></section>}
      {module.id === "contratos" && role === "owner" && <section className="panel mb-6"><h2 className="font-display text-2xl mb-3">Plazo y penalización</h2><p>Estado de configuración inicial pendiente de consulta. No se habilita edición hasta comprobar si ya existe una versión.</p></section>}
      {module.id === "cobranza" && <PaymentTotals rows={rows} />}
      {/* Vacío inicial (doc 15 §9): sin búsqueda, filtro ni exportación; solo crear el primero. */}
      {rows.length > 0 && <div className="flex flex-wrap items-center gap-3 mb-5"><div className="flex-1 min-w-48"><SearchField id={`buscar-${module.id}`} label={reader ? "Buscar" : "Buscar en la demostración"} value={query} onChange={setQuery} placeholder="Nombre, estado o concepto" /></div>
        <label><span className="label block mb-2">Estado</span><select className="input" value={filter} onChange={event => setFilter(event.target.value)}><option value="">Todos</option>{[...new Set(rows.flatMap(row => [row.status, row.active].filter(Boolean)))].map(status => <option key={status}>{status}</option>)}</select></label>
        <button className="secondary self-end" disabled={!shown.length} onClick={exportCsv}><Download size={16} />{reader ? "Exportar CSV" : "Exportar demo"}</button>
      </div>}
      {!shown.length ? (!rows.length && module.empty ? <div className="panel text-center py-12"><h2 className="font-display text-2xl mb-3">{module.empty.title}</h2><p className="muted mx-auto max-w-xl">{module.empty.text}</p>{canEdit ? <button className="primary mt-6" onClick={() => start()}><Plus size={18} />{module.empty.action}</button> : <p className="caption mt-4">Pídele al propietario que lo configure.</p>}</div> : <div className="panel text-center py-12"><h2 className="font-display text-2xl mb-3">{query || filter ? "Sin coincidencias" : reader ? "Sin registros" : "Sin registros en esta demostración"}</h2>{!reader && <p className="muted">Esto no representa el estado de los datos reales de tu gimnasio.</p>}</div>) : <div className="overflow-x-auto rounded-2xl border border-neutral-700"><table className="w-full text-left text-sm"><thead className="bg-neutral-900"><tr><th className="p-4">Registro</th><th className="p-4">Detalle</th><th className="p-4">Estado</th><th className="p-4">Acciones</th></tr></thead><tbody>{shown.map((row, index) => <tr key={index} className="border-t border-neutral-700"><td className="p-4 font-semibold">{row.name || row.email}</td><td className="p-4 text-neutral-400">{summary(module, row)}</td><td className="p-4"><StatusBadge tone={toneOf(row.active || row.status)}>{row.active || STATUS_LABEL[row.status] || row.status || "Ejemplo"}</StatusBadge></td><td className="p-4"><button className="quiet mr-3" onClick={() => { setDetail(row); setRemoteState(""); }}>Ver detalle</button>{canEdit && module.id !== "accesos" && !reader?.write?.createOnly && <button className="quiet" onClick={() => start(row, rows.indexOf(row))}>Editar</button>}{canEdit && reader?.cancel && !reader.cancel.hidden(row) && (confirming === row.id ? <button className="danger" disabled={saving} onClick={() => cancelRow(row)}>{reader.cancel.confirm}</button> : <button className="danger-outline" disabled={saving} onClick={() => setConfirming(row.id)}>{reader.cancel.label}</button>)}</td></tr>)}</tbody></table></div>}
    </>}
    {detail && <section className="panel mt-6" aria-label="Detalle seleccionado"><div className="flex justify-between gap-3"><h2 className="font-display text-2xl mb-4">{detail.name || "Solicitud de apertura"}</h2><button className="quiet" onClick={() => setDetail(null)}>Cerrar detalle</button></div><dl className="grid gap-3 sm:grid-cols-2">{Object.entries(detail).map(([key, value]) => <div key={key}><dt className="caption">{module.fields.find(field => field.key === key)?.label || key}</dt><dd className="break-words">{value}</dd></div>)}</dl>
      {module.id === "accesos" && remoteState && <div className="mt-6"><p role="status" className="notice">{remoteState === "waiting" ? "Simulación: orden aceptada, esperando al gateway. Aún no hay apertura confirmada." : remoteState === "confirmed" ? "Simulación: apertura confirmada por el gateway. No confirma paso físico." : remoteState === "manual" ? "Simulación: entrada manual registrada con motivo." : "Simulación: el gateway no confirmó la apertura. No se reintenta automáticamente."}</p>
        {remoteState === "waiting" && <div className="flex flex-wrap gap-3 mt-4"><button className="secondary" onClick={() => { setRemoteState("confirmed"); store.log(scope, "Apertura confirmada (demo)", detail.reason); }}>Simular confirmación</button><button className="secondary" onClick={() => setRemoteState("timeout")}>Simular sin respuesta</button></div>}
        {remoteState === "timeout" && <form className="mt-4" onSubmit={event => { event.preventDefault(); store.log(scope, "Entrada manual (demo)", cancelReason); setRemoteState("manual"); }}><label className="label">Motivo de entrada manual<input required className="input mt-2" value={cancelReason} onChange={event => setCancelReason(event.target.value)} /></label><button className="primary mt-3">Simular entrada manual</button></form>}
      </div>}
      {module.id === "clases" && <div className="mt-6"><h3 className="font-semibold">Reservados</h3><p className="muted mt-2">Lista pendiente de integración; no hay reservas reales en la demostración.</p>{canEdit && <form onSubmit={event => { event.preventDefault(); store.setRows(scope, rows.map(row => row === detail ? { ...row, status: "Cancelada", cancellation_scope: cancelScope } : row)); store.log(scope, `Cancelar sesión: ${cancelScope}`, cancelReason); setDetail(null); setMessage("Cancelación simulada. No se notificó a reservados; la propagación real a la serie requiere backend."); }} className="grid gap-3 mt-4"><label className="label">Alcance<select className="input mt-2" value={cancelScope} onChange={event => setCancelScope(event.target.value)}><option>Solo esta sesión</option><option>Esta y las siguientes</option></select></label><label className="label">Motivo<input className="input mt-2" required value={cancelReason} onChange={event => setCancelReason(event.target.value)} /></label><button className="secondary">Confirmar cancelación simulada</button></form>}</div>}
    </section>}
  </div>;
}


const STATUS_LABEL: Record<string, string> = { paid: "Pagado", requires_action: "El banco pide confirmación", failed: "Falló el cobro", suspended: "Suspendido", pending: "Pendiente", canceled: "Cancelado", refunded: "Reembolsado" };

// Estado de cuenta: totales de los pagos mostrados (en producción los calcula el servidor).
function PaymentTotals({ rows }: { rows: DemoRow[] }) {
  const sum = (status: string, key = "amount") => rows.filter(r => r.status === status).reduce((total, r) => total + (Number(r[key]) || 0), 0);
  const mxn = (n: number) => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(n);
  const cards = [
    { label: "Cobrado", value: mxn(sum("paid")), note: `Neto después de comisiones: ${mxn(sum("paid", "net"))}` },
    { label: "Esperando confirmación del banco", value: mxn(sum("requires_action")), note: `${rows.filter(r => r.status === "requires_action").length} pagos` },
    { label: "Cobros fallidos", value: mxn(sum("failed")), note: `${rows.filter(r => r.status === "failed").length} pagos por reintentar` },
  ];
  return <div className="grid sm:grid-cols-3 gap-3 mb-6">{cards.map(card => <div className="panel" key={card.label}><p className="eyebrow">{card.label}</p><p className="text-2xl font-bold mt-2 tabular-nums">{card.value}</p><p className="caption mt-1">{card.note}</p></div>)}</div>;
}

// Texto de la columna "Detalle". Para reembolsos, qué se devuelve y en qué plazo.
function summary(module: { id: string; fields: { key: string; label: string }[] }, row: Record<string, string>) {
  if (module.id === "reembolsos") {
    const parts = module.fields.filter(f => f.key.startsWith("pct_") && Number(row[f.key]) > 0).map(f => `${f.label} ${row[f.key]} %`);
    return `${parts.join(", ")} · ${row.days} ${(row.day_type ?? "días").toLowerCase()} desde el pago · Autoriza: ${row.authorized_role}`;
  }
  if (module.id === "conceptos") return `${row.type} · $${row.amount}`;
  if (module.id === "areas") {
    const hours = row.schedule === "Mismo horario todos los días" ? `${row.opens}–${row.closes} todos los días` : row.schedule === "Horario distinto por día" ? row.weekly : "24 horas";
    return `${hours} · ${row.access === "Solo algunos planes" ? `Planes: ${row.plans}` : "Todos los planes"}`;
  }
  if (module.id === "accesos" && row.date) return `${row.date.slice(11)} · ${row.point} · ${row.origin}${row.reason ? ` · ${row.reason}` : ""}`;
  if (module.id === "cobranza" && row.member) return `${row.member} · ${row.concept} · $${row.amount} · ${row.date}`;
  if (module.id === "riesgo" && row.owes) return `${row.owes} · ${row.grace_until ? `gracia hasta ${row.grace_until}` : `reconexión antes de ${row.reconnection_deadline}`}`;
  if (module.id === "reportes" && row.income) return `${row.accesses} accesos · ${row.rejected} rechazados · ${row.new_members} altas · $${row.income}`;
  if (module.id === "tarjetas") return `${row.person} · ${row.movement}`;
  if (module.id === "motivos") return row.type;
  if (module.id === "cierres") return `${row.start?.replace("T", " ")} a ${row.end?.replace("T", " ")}${row.emergency === "Sí" ? " · emergencia" : ""}`;
  if (module.id === "dispositivos") return `${row.gym} · ${row.point} · ${row.type}`;
  if (module.id === "organizaciones") return `${row.owner} · hasta ${row.gym_limit} sucursales · ${row.modules}`;
  if (module.id === "auditoria" && row.actor) return `${row.scope} · ${row.actor} · ${row.reason}`;
  if (module.id === "salones") return `Aforo ${row.capacity} · ${row.opens}–${row.closes}`;
  if (module.id === "actividades") return `${row.instructor} · ${row.minutes} min · cupo ${row.capacity} · ${row.who === "Solo algunos planes" ? `Planes: ${row.plans}` : "Todos los planes"}`;
  return Object.entries(row).filter(([key]) => !["name", "status", "active", "reason"].includes(key)).slice(0, 3).map(([, value]) => value).join(" · ");
}
