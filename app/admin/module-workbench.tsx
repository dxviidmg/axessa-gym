"use client";
import { useRef, useState, type FormEvent } from "react";
import { Plus, Search, ArrowLeft, Download, Check, ShieldCheck, Clock3 } from "lucide-react";
import { ADMIN_MODULES, validateModule, type Module } from "@/lib/admin-modules";
import type { Role } from "@/lib/staff";
import { usePrototype, type DemoRow } from "./prototype-store";

export default function ModuleWorkbench({ moduleId, role, gymId }: { moduleId: string; role: Role; gymId: string }) {
  const definition = ADMIN_MODULES.find(item => item.id === moduleId);
  if (!definition || !definition.roles.includes(role)) return <p className="notice">Este módulo no está disponible para tu rol.</p>;
  return <Workbench key={`${moduleId}:${gymId}`} module={definition} role={role} gymId={gymId} />;
}

function Workbench({ module, role, gymId }: { module: Module; role: Role; gymId: string }) {
  const store = usePrototype();
  const scope = `${gymId}:${module.id}`;
  const rows = module.id === "auditoria" ? store.audit.filter(row => row.scope.startsWith(`${gymId}:`)) : store.rows[scope] ?? module.rows ?? [];
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<DemoRow>({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [detail, setDetail] = useState<DemoRow | null>(null);
  const [remoteState, setRemoteState] = useState("");
  const [cancelScope, setCancelScope] = useState("Solo esta sesión");
  const [cancelReason, setCancelReason] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const canEdit = module.editors.includes(role);
  const formOpen = creating || editing !== null;
  const isSingleton = module.id === "reglas";
  const shown = rows.filter(row => Object.values(row).join(" ").toLowerCase().includes(query.toLowerCase()) && (!filter || Object.values(row).includes(filter)));
  const focusTitle = () => requestAnimationFrame(() => heading.current?.focus());
  const start = (row?: DemoRow, index?: number) => { setDraft(row ? { ...row, reason: "" } : {}); setEditing(index ?? null); setCreating(!row); setError(""); setMessage(""); setDetail(null); focusTitle(); };
  const finish = (event: FormEvent) => {
    event.preventDefault();
    const validation = validateModule(module.id, draft, rows.filter((_, index) => index !== editing));
    if (validation) { setError(validation); return; }
    const clean = { ...draft };
    for (const field of module.fields) if (field.when && draft[field.when[0]] !== field.when[1]) delete clean[field.key];
    if (module.id === "accesos") {
      setRemoteState("waiting"); setDetail(clean); setCreating(false); setEditing(null); return;
    }
    const saved = { ...clean, name: clean.name || module.title, status: clean.status || "Borrador de demostración" };
    const next = editing !== null ? rows.map((row, index) => index === editing ? saved : row) : isSingleton ? [saved] : [...rows, saved];
    store.setRows(scope, next); store.log(scope, `${editing !== null ? "Editar" : "Crear"} ${module.title}`, clean.reason || "Vista previa de configuración");
    setCreating(false); setEditing(null); setMessage("Cambios aplicados solo a la demostración. No se enviaron al servidor."); focusTitle();
  };
  const exportCsv = () => {
    const keys = [...new Set(shown.flatMap(row => Object.keys(row)))];
    const cell = (value: string) => `"${(/^[=+@\-]/.test(value) ? "'" + value : value).replaceAll('"', '""')}"`;
    const csv = [keys, ...shown.map(row => keys.map(key => row[key] ?? ""))].map(row => row.map(cell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `DEMO-${module.id}.csv`; anchor.click(); URL.revokeObjectURL(url);
  };
  return <div className="max-w-6xl">
    <p className="eyebrow mb-2">{module.group} · {gymId === "platform" ? "Axessa" : "Sucursal seleccionada"}</p>
    <div className="flex flex-wrap justify-between gap-4 mb-4"><div><h1 ref={heading} tabIndex={-1} className="title mb-3">{module.title}</h1><p className="muted max-w-2xl">{module.description}</p></div>
      {canEdit && !formOpen && module.id !== "recepcion" && <button className="primary self-start" onClick={() => isSingleton && rows.length ? start(rows[0], 0) : start()}><Plus size={18} />{isSingleton && rows.length ? "Editar reglas" : module.action}</button>}
    </div>
    <p className="notice mb-6"><strong>Modo demostración.</strong> Datos de ejemplo y cambios en memoria. No modifica tu gimnasio, envía mensajes, cobra ni abre puertas. Al recargar se restablece.</p>
    {module.note && <p className="caption mb-6">{module.note}</p>}
    {message && <p role="status" className="notice mb-5">{message}</p>}
    {module.id === "recepcion" ? <AssistedEnrollment /> : formOpen ? <form className="panel" onSubmit={finish}>
      <button type="button" className="quiet gap-2 mb-5" onClick={() => { setCreating(false); setEditing(null); }}><ArrowLeft size={16} />Cancelar edición</button>
      <h2 className="font-display text-2xl mb-6">{editing !== null ? "Editar" : module.action} · Vista previa</h2>
      <div className="grid gap-5 md:grid-cols-2">{module.fields.filter(field => !field.when || draft[field.when[0]] === field.when[1]).map(field => <label key={field.key} className={`label ${field.type === "textarea" ? "md:col-span-2" : ""}`}>
        {field.label}{field.required ? " *" : " (opcional)"}
        {field.type === "select" ? <select required={field.required} className="input mt-2" value={draft[field.key] ?? ""} onChange={event => setDraft({ ...draft, [field.key]: event.target.value })}><option value="">Selecciona una opción</option>{field.options?.map(option => <option key={option}>{option}</option>)}</select>
          : field.type === "textarea" ? <textarea required={field.required} className="input mt-2 min-h-28" value={draft[field.key] ?? ""} onChange={event => setDraft({ ...draft, [field.key]: event.target.value })} />
          : <input required={field.required} className="input mt-2" type={field.type ?? "text"} min={field.min} max={field.max} step={field.key === "amount" || field.key === "penalty_value" || field.key === "percent" ? "0.01" : undefined} value={draft[field.key] ?? ""} onChange={event => setDraft({ ...draft, [field.key]: event.target.value })} />}
        {field.hint && <span className="caption block mt-2 font-normal">{field.hint}</span>}
      </label>)}</div>
      {error && <p role="alert" className="error mt-5">{error}</p>}
      <button type="submit" className="primary mt-6">{module.id === "accesos" ? "Simular solicitud" : "Aplicar a la demostración"}</button>
    </form> : <>
      {module.id === "stripe" && <section className="panel mb-6"><ShieldCheck size={28} /><h2 className="font-display text-2xl mt-3">Cuenta de la organización</h2><p className="muted my-3">Estado no consultado. No se presume que Stripe esté conectado.</p><button className="secondary" disabled>Stripe Connect · pendiente de decisión</button></section>}
      {module.id === "contratos" && role === "owner" && <section className="panel mb-6"><h2 className="font-display text-2xl mb-3">Plazo y penalización</h2><p>Estado de configuración inicial pendiente de consulta. No se habilita edición hasta comprobar si ya existe una versión.</p></section>}
      {module.id === "cobranza" && <div className="grid sm:grid-cols-3 gap-3 mb-6">{["Pagos del periodo", "Verificación bancaria", "Facturación del mes"].map(label => <div className="panel" key={label}><p className="eyebrow">{label}</p><p className="text-xl mt-2">Datos de muestra</p></div>)}</div>}
      <div className="flex flex-wrap items-center gap-3 mb-5"><label className="flex-1 min-w-48"><span className="label flex gap-2 items-center mb-2"><Search size={16} />Buscar en la demostración</span><input className="input" value={query} onChange={event => setQuery(event.target.value)} placeholder="Nombre, estado o concepto" /></label>
        <label><span className="label block mb-2">Estado</span><select className="input" value={filter} onChange={event => setFilter(event.target.value)}><option value="">Todos</option>{[...new Set(rows.flatMap(row => [row.status, row.active].filter(Boolean)))].map(status => <option key={status}>{status}</option>)}</select></label>
        <button className="secondary self-end" disabled={!shown.length} onClick={exportCsv}><Download size={16} />Exportar demo</button>
      </div>
      {!shown.length ? <div className="panel text-center py-12"><h2 className="font-display text-2xl mb-3">{query || filter ? "Sin coincidencias" : "Sin registros en esta demostración"}</h2><p className="muted">Esto no representa el estado de los datos reales de tu gimnasio.</p></div> : <div className="overflow-x-auto rounded-2xl border border-neutral-700"><table className="w-full text-left text-sm"><thead className="bg-neutral-900"><tr><th className="p-4">Registro</th><th className="p-4">Detalle</th><th className="p-4">Estado</th><th className="p-4">Acciones</th></tr></thead><tbody>{shown.map((row, index) => <tr key={index} className="border-t border-neutral-700"><td className="p-4 font-semibold">{row.name || row.email}</td><td className="p-4 text-neutral-400">{Object.entries(row).filter(([key]) => !["name", "status", "active", "reason"].includes(key)).slice(0, 3).map(([, value]) => value).join(" · ")}</td><td className="p-4"><span className="badge">{row.status || row.active || "Ejemplo"}</span></td><td className="p-4"><button className="quiet mr-3" onClick={() => { setDetail(row); setRemoteState(""); }}>Ver detalle</button>{canEdit && module.id !== "accesos" && <button className="quiet" onClick={() => start(row, rows.indexOf(row))}>Editar</button>}</td></tr>)}</tbody></table></div>}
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

function AssistedEnrollment() {
  const [step, setStep] = useState(0);
  const [data, setData] = useState<Record<string, string>>({});
  const [consent, setConsent] = useState(false);
  const [paid, setPaid] = useState(false);
  const stages = ["Correo", "Datos", "Privacidad", "Identidad", "Plan", "Pago"];
  return <section className="panel max-w-3xl"><ol className="flex flex-wrap gap-3 mb-6" aria-label="Pasos del alta">{stages.map((stage, i) => <li className="badge" key={stage} aria-current={step === i ? "step" : undefined}>{i + 1}. {stage}</li>)}</ol><h2 className="font-display text-2xl mb-4">{stages[step]}</h2>
    <form onSubmit={event => { event.preventDefault(); setStep(value => Math.min(value + 1, 5)); }}>
      {step === 0 && <><label className="label">Correo del cliente<input type="email" required className="input mt-2 mb-4" value={data.email ?? ""} onChange={event => setData({ ...data, email: event.target.value })} /></label><p className="caption mb-3">No se envía ningún código. Para recorrer la demo introduce 123456.</p><label className="label">Código dictado por el cliente<input required pattern="123456" title="Código de demostración: 123456" className="input mt-2" value={data.code ?? ""} onChange={event => setData({ ...data, code: event.target.value })} /></label></>}
      {step === 1 && <div className="grid gap-4">{["Nombre", "Apellidos", "Teléfono"].map(label => <label className="label" key={label}>{label}<input required className="input mt-2" value={data[label] ?? ""} onChange={event => setData({ ...data, [label]: event.target.value })} /></label>)}</div>}
      {step === 2 && <><p className="notice mb-4">El aviso legal debe llegar versionado del backend. Este texto no sustituye el documento real.</p><label className="flex gap-3 items-center"><input type="checkbox" required checked={consent} onChange={event => setConsent(event.target.checked)} />Simular aceptación del aviso por el cliente</label></>}
      {step === 3 && <p className="notice">Captura de identificación y foto: se reutilizará el flujo existente cuando la API devuelva el ID del alta asistida y la evidencia de consentimiento. No captures documentos reales en esta demo.</p>}
      {step === 4 && <label className="label">Plan de demostración<select required className="input mt-2" value={data.plan ?? ""} onChange={event => setData({ ...data, plan: event.target.value })}><option value="">Selecciona</option><option>Mensual (demo)</option><option>10 visitas (demo)</option></select></label>}
      {step === 5 && <div><Clock3 size={32} /><h3 className="text-xl font-semibold mt-3">{paid ? "Pago simulado confirmado" : "Esperando pago · simulación"}</h3><p className="muted my-4">La API proporcionará el QR y la liga de checkout y notificará el pago. No se inventa un QR de pago ni se envía correo.</p><button type="button" className="secondary" disabled={paid} onClick={() => setPaid(true)}><Check size={16} />Simular confirmación de pago</button></div>}
      <div className="flex gap-3 mt-6">{step > 0 && <button type="button" className="secondary" onClick={() => setStep(value => value - 1)}>Anterior</button>}{step < 5 && <button className="primary">Continuar demo</button>}</div>
    </form>
  </section>;
}
