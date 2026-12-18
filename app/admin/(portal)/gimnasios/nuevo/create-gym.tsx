"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Building2, Check, Clock3, MapPin } from "lucide-react";
import type { ApiError, GymCreate, StaffGym } from "@/lib/api/types";
import { useStaffApi } from "../../../staff-api";
import { useGymExperience, useStaff } from "../../shell";

const DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const STEPS = ["Datos de la sucursal", "Horarios", "Revisión"];
const INITIAL = { name: "", phone: "", street: "", number: "", neighborhood: "", postalCode: "", city: "", state: "" };
const FIELDS = [
  ["name", "Nombre de la sucursal", "Ej. Sucursal Centro"],
  ["phone", "Teléfono de contacto", "10 dígitos"],
  ["street", "Calle", "Nombre de la calle"], ["number", "Número exterior", "Ej. 120 o S/N"],
  ["neighborhood", "Colonia", "Colonia"], ["postalCode", "Código postal", "5 dígitos"],
  ["city", "Ciudad", "Ciudad"], ["state", "Estado", "Estado"],
] as const;

// Arma el cuerpo de POST /api/staff/gyms/ (GymCreate en docs/api/openapi.yaml).
function toRequest(data: typeof INITIAL, hours: { closed: boolean; opens: string; closes: string }[], open24Hours: boolean): GymCreate {
  return {
    name: data.name.trim(),
    phone: data.phone,
    address: { street: data.street.trim(), number: data.number.trim(), neighborhood: data.neighborhood.trim(), postal_code: data.postalCode, city: data.city.trim(), state: data.state.trim() },
    timezone: "America/Mexico_City",
    schedule: open24Hours
      ? { open_24h: true, days: [] }
      : { open_24h: false, days: hours.map((day, index) => ({ weekday: index + 1, closed: day.closed, opens: day.closed ? null : day.opens, closes: day.closed ? null : day.closes })) },
  };
}

function createError(status: number, body: ApiError | null): string {
  if (status === 404 || status === 405) return "La creación de sucursales aún no está disponible en el servidor.";
  const fields = body?.detail && typeof body.detail === "object" ? (body.detail as { fields?: Record<string, string> }).fields : undefined;
  if (fields) return [body?.message, ...Object.values(fields)].filter(Boolean).join(" ");
  return body?.message ?? "No pudimos crear la sucursal. Intenta de nuevo.";
}

export default function CreateGym() {
  const { staff } = useStaff();
  const api = useStaffApi();
  const experience = useGymExperience();
  const single = experience?.mode === "single";
  const blocked = experience !== null && experience.mode !== "unknown" && !experience.canCreate;
  const back = single && experience ? experience.home : "/admin/cadena";
  const [step, setStep] = useState(0);
  const [data, setData] = useState(INITIAL);
  const [hours, setHours] = useState(DAYS.map((day, i) => ({ day, closed: i === 6, opens: "06:00", closes: "22:00" })));
  const [open24Hours, setOpen24Hours] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  // Una llave por intento de creación: si se reenvía (doble clic, red lenta), el servidor no duplica.
  const idempotencyKey = useRef<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const go = (next: number) => { setError(""); setStep(next); requestAnimationFrame(() => heading.current?.focus()); };
  const create = async () => {
    idempotencyKey.current ??= crypto.randomUUID();
    setSaving(true);
    setError("");
    try {
      const { res, body } = await api<StaffGym & ApiError>("staff/gyms/", {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey.current },
        body: JSON.stringify(toRequest(data, hours, open24Hours)),
      });
      // Recarga completa: el shell vuelve a pedir /api/me/ y ve la sucursal nueva en borrador.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- se necesita recargar /api/me/
      if (res.ok && body) return window.location.assign(`/admin/s/${body.id}`);
      setError(createError(res.status, body));
    } catch {
      setError("No pudimos crear la sucursal. Revisa tu conexión e intenta de nuevo.");
    }
    setSaving(false);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (step === 0 && Object.values(data).some(value => !value.trim())) { setError("Completa todos los datos de la sucursal."); return; }
    if (step === 1 && !open24Hours) {
      if (hours.every(day => day.closed)) { setError("Selecciona al menos un día de operación."); return; }
      const invalid = hours.find(day => !day.closed && (!day.opens || !day.closes || day.closes <= day.opens));
      if (invalid) { setError(`${invalid.day}: el cierre debe ser posterior a la apertura. Los horarios nocturnos quedan pendientes de definir.`); return; }
    }
    if (step < 2) go(step + 1);
    else void create();
  };
  if (staff.role !== "owner") return <p className="notice">La creación de sucursales está disponible para el propietario.</p>;
  // El paquete confirmado ya no permite más sucursales (el backend lo vuelve a validar al crear).
  if (blocked) return <div className="grid max-w-3xl gap-4"><p role="alert" className="notice">{experience?.message ?? "Tu paquete no permite crear más sucursales. Solicita a Axessa una ampliación."}</p><Link className="quiet w-fit" href={experience?.home ?? "/admin"}>{single ? "Ir a mi gimnasio" : "Volver a la cadena"}</Link></div>;

  return <div className="max-w-6xl">
    {!(single && experience?.canCreate) && <Link className="quiet inline-flex items-center gap-2 mb-6" href={back}><ArrowLeft size={16} />{single ? "Volver a mi gimnasio" : "Volver a la cadena"}</Link>}
    <p className="eyebrow mb-2">Tu organización · Nueva sucursal</p>
    <h1 ref={heading} tabIndex={-1} className="title mb-3">{single ? "Configura tu gimnasio" : "Crea tu próxima sucursal"}</h1>
    <p className="muted mb-6">Define dónde está y cuándo opera. Al crearla queda en borrador y te guiamos por el resto de la configuración.</p>
    <>
      <ol aria-label="Progreso de creación" className="mb-8 grid grid-cols-3 gap-2">
        {STEPS.map((label, index) => <li key={label} aria-current={step === index ? "step" : undefined} className={`border-t-2 pt-3 ${index <= step ? "border-white" : "border-neutral-700 text-neutral-400"}`}>
          <span className="caption">Paso {index + 1}</span><p className="mt-1 text-sm font-semibold">{label}</p>
        </li>)}
      </ol>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <form className="panel" onSubmit={submit}>
          <h2 className="font-display text-2xl mb-2">{STEPS[step]}</h2>
          {step === 0 && <><p className="muted mb-6">La sucursal pertenecerá a tu organización. Todos los campos son obligatorios.</p>
            <div className="grid gap-5 sm:grid-cols-2">{FIELDS.map(([key, label, placeholder]) => <div key={key} className={key === "name" ? "sm:col-span-2" : ""}>
              <label className="label block mb-2" htmlFor={key}>{label}</label>
              <input id={key} className="input w-full" value={data[key]} required maxLength={key === "phone" ? 10 : key === "postalCode" ? 5 : 160}
                type={key === "phone" ? "tel" : "text"} inputMode={key === "phone" || key === "postalCode" ? "numeric" : "text"}
                pattern={key === "phone" ? "[0-9]{10}" : key === "postalCode" ? "[0-9]{5}" : undefined}
                title={key === "phone" ? "Ingresa 10 dígitos" : key === "postalCode" ? "Ingresa 5 dígitos" : undefined}
                placeholder={placeholder} onChange={event => setData({ ...data, [key]: event.target.value })} />
            </div>)}</div></>}
          {step === 1 && <>
            <p className="muted mb-4">Horario local de la sucursal: America/Mexico_City. Revisa cada día antes de continuar.</p>
            <label className="card flex items-start gap-3 mb-5 cursor-pointer">
              <input type="checkbox" className="mt-1" checked={open24Hours} onChange={event => { setOpen24Hours(event.target.checked); setError(""); }} />
              <span><span className="block font-semibold">Abierto las 24 horas, todos los días</span><span className="caption block mt-1">Opera de lunes a domingo sin cierre. No necesitas capturar horarios.</span></span>
            </label>
            {open24Hours ? <p role="status" className="notice">Horario 24/7 seleccionado. Puedes continuar a la revisión.</p> : <>
            <button type="button" className="secondary mb-5" onClick={() => setHours(hours.map((day, i) => i > 0 && i < 5 ? { ...day, opens: hours[0].opens, closes: hours[0].closes, closed: hours[0].closed } : day))}>Copiar lunes a viernes</button>
            <div className="grid gap-4">{hours.map((day, index) => <fieldset key={day.day} className="border-b border-neutral-700 pb-4">
              <legend className="font-semibold mb-2">{day.day}</legend>
              <label className="inline-flex items-center gap-2 mb-3 min-h-11"><input type="checkbox" checked={day.closed} onChange={event => setHours(hours.map((item, i) => i === index ? { ...item, closed: event.target.checked } : item))} />Cerrado</label>
              {!day.closed && <div className="grid grid-cols-2 gap-3">{(["opens", "closes"] as const).map(key => <label key={key} className="label">{key === "opens" ? "Apertura" : "Cierre"}<input className="input mt-2 w-full" type="time" required value={day[key]} onChange={event => setHours(hours.map((item, i) => i === index ? { ...item, [key]: event.target.value } : item))} /></label>)}</div>}
            </fieldset>)}</div>
            </>}
          </>}
          {step === 2 && <div className="grid gap-6 mt-6">
            <section><div className="flex justify-between gap-3"><h3 className="font-semibold">Datos de la sucursal</h3><button type="button" className="quiet" onClick={() => go(0)}>Editar datos</button></div>
              <p className="mt-3">{data.name}</p><p className="muted">{data.street} {data.number}, {data.neighborhood}, CP {data.postalCode}</p><p className="muted">{data.city}, {data.state} · {data.phone}</p></section>
            <section><div className="flex justify-between gap-3"><h3 className="font-semibold">Horarios de operación</h3><button type="button" className="quiet" onClick={() => go(1)}>Editar horarios</button></div>
              {open24Hours ? <p className="mt-3">Abierto las 24 horas, todos los días (24/7).</p> : <dl className="mt-3 grid gap-2">{hours.map(day => <div key={day.day} className="flex justify-between gap-3"><dt>{day.day}</dt><dd className="muted">{day.closed ? "Cerrado" : `${day.opens} – ${day.closes}`}</dd></div>)}</dl>}</section>
            <p className="notice">Se creará en <strong>borrador</strong>: no vende ni abre puertas. Después completarás políticas de cobro, conceptos, planes y contrato, todo desde cero, y la activarás tú.</p>
          </div>}
          {error && <p role="alert" className="error mt-4">{error}</p>}
          <div className="flex flex-wrap justify-between gap-3 mt-8 border-t border-neutral-700 pt-5">
            {step > 0 ? <button type="button" className="secondary" onClick={() => go(step - 1)}><ArrowLeft size={16} />Anterior</button> : !(single && experience?.canCreate) && <Link className="secondary" href={back}>Cancelar</Link>}
            <button className="primary" type="submit" disabled={saving}>{step === 2 ? (saving ? "Creando…" : "Crear sucursal") : "Continuar"}{step === 2 ? <Check size={16} /> : <ArrowRight size={16} />}</button>
          </div>
        </form>
        <aside className="card lg:sticky lg:top-6">
          <Building2 size={26} aria-hidden className="mb-4" /><h2 className="font-display text-xl mb-3">{data.name || "Tu nueva sucursal"}</h2>
          <p className="caption flex items-center gap-2 mb-3"><MapPin size={16} aria-hidden />{data.city || "Ubicación por definir"}{data.state ? `, ${data.state}` : ""}</p>
          <p className="caption flex items-center gap-2"><Clock3 size={16} aria-hidden />{open24Hours ? "Abierto 24/7 · Todos los días" : `${hours.filter(day => !day.closed).length} días de operación propuestos`}</p>
          <div className="border-t border-neutral-700 mt-5 pt-5"><h3 className="font-semibold mb-3">Después de crearla</h3><ul className="space-y-3 text-sm text-neutral-400"><li>Horarios y áreas de acceso</li><li>Reglas y conceptos de cobro</li><li>Planes y contrato</li><li>Pagos con Stripe (los carga Axessa)</li><li>Activar la sucursal</li></ul></div>
        </aside>
      </div>
    </>
  </div>;
}
