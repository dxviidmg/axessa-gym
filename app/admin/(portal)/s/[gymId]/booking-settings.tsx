"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

import type { ApiError, ClassDuration, ClassSettings, ClassSettingsInput } from "@/lib/api/types";
import { UNIT_LABEL, bookingWindow, formatDuration, isConfigured, validateSettings, type SettingsErrors, type Unit } from "@/lib/class-settings";
import { branchHref } from "@/lib/navigation";
import { useStaffApi } from "../../../staff-api";

// Tiempos de reserva de la sucursal (D-64, docs/13 §5). Aplican igual a todas sus clases.
// Sin valores precargados: mientras falten, los socios no pueden reservar.

type Key = "open_before" | "close_before" | "cancel_before";
type Draft = Record<Key, { value: string; unit: Unit | "" }>;

const FIELDS: { key: Key; label: string; help: string }[] = [
  { key: "open_before", label: "Abrir reservas con anticipación de", help: "Cuánto antes del inicio de la clase se puede empezar a reservar. Mínimo 1 hora, máximo 60 días." },
  { key: "close_before", label: "Cerrar reservas antes del inicio", help: "Hasta cuándo se puede reservar. Usa 0 para permitir reservar hasta que empiece." },
  { key: "cancel_before", label: "Permitir cancelaciones hasta", help: "Hasta cuándo el socio puede cancelar su reserva desde la app. Al cancelar, su lugar queda libre para otra persona." },
];

const fieldsOf = (body: ApiError | null) => (body?.detail as { fields?: SettingsErrors } | null | undefined)?.fields;
const toDraft = (s: ClassSettings | null): Draft =>
  Object.fromEntries(FIELDS.map(({ key }) => [key, s?.[key] ? { value: String(s[key]!.value), unit: s[key]!.unit } : { value: "", unit: "" }])) as Draft;
const toInput = (d: Draft): ClassSettingsInput =>
  Object.fromEntries(FIELDS.map(({ key }) => [key, { value: d[key].value === "" ? NaN : Number(d[key].value), unit: d[key].unit }])) as unknown as ClassSettingsInput;

const when = (date: Date) =>
  date.toLocaleString("es-MX", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

export default function BookingSettings({ gymId, canEdit }: { gymId: number; canEdit: boolean }) {
  const api = useStaffApi();
  const [settings, setSettings] = useState<ClassSettings | null>(null);
  const [loadError, setLoadError] = useState("");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft>(toDraft(null));
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<SettingsErrors & { form?: string }>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    api<ClassSettings & ApiError>(`staff/gyms/${gymId}/class-settings/`)
      .then(({ res, body }) => {
        if (!active) return;
        if (!res.ok || !body) return setLoadError(res.status === 404 ? "Los tiempos de reserva aún no están disponibles en el servidor." : (body?.message ?? "No pudimos consultar los tiempos de reserva."));
        setSettings(body);
        setDraft(toDraft(body));
        setEditing(!isConfigured(body));
      })
      .catch(() => active && setLoadError("No pudimos consultar los tiempos de reserva. Revisa tu conexión."));
    return () => {
      active = false;
    };
  }, [api, gymId]);

  const configured = isConfigured(settings);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const input = { ...toInput(draft), ...(configured ? { reason: reason.trim() } : {}) };
    const local = validateSettings(input, configured);
    if (Object.keys(local).length) return setErrors(local);
    setSaving(true);
    try {
      const { res, body } = await api<ClassSettings & ApiError>(`staff/gyms/${gymId}/class-settings/`, { method: "PUT", body: JSON.stringify(input) });
      if (!res.ok || !body) return setErrors({ ...(fieldsOf(body) ?? {}), form: body?.message ?? "No pudimos guardar los tiempos." });
      setSettings(body);
      setDraft(toDraft(body));
      setReason("");
      setErrors({});
      setEditing(false);
      setMessage("Tiempos guardados. Aplican a las reservas nuevas de todas las clases de esta sucursal.");
    } finally {
      setSaving(false);
    }
  };

  // Ejemplo fijo para que el owner vea el efecto: una clase el lunes 12 de enero a las 9:00.
  const example = (() => {
    const input = toInput(draft);
    if (Object.keys(validateSettings(input, false)).length) return null;
    const start = new Date(2026, 0, 12, 9, 0);
    return { start, ...bookingWindow(start, input) };
  })();

  return (
    <div className="grid max-w-3xl gap-6">
      <div>
        <h1 className="title mb-2">Tiempos de reserva</h1>
        <p className="muted">Aplican igual a todas las clases de esta sucursal. Otra sucursal puede tener tiempos distintos.</p>
      </div>

      {loadError && <p role="alert" className="notice">{loadError}</p>}
      {!loadError && !settings && <p role="status" className="muted">Cargando…</p>}

      {settings && !configured && (
        <p className="notice">
          <strong>Aún no configurados.</strong> Mientras falten, tus socios no pueden reservar clases. No hay valores sugeridos: elige los que usa tu gimnasio.
        </p>
      )}

      {settings && configured && !editing && (
        <section className="panel grid gap-4" aria-labelledby="current-title">
          <h2 id="current-title" className="text-xl font-bold">Tiempos actuales</h2>
          <dl className="grid gap-3 sm:grid-cols-3">
            {FIELDS.map(({ key, label }) => (
              <div key={key}>
                <dt className="caption">{label}</dt>
                <dd className="mt-1 font-semibold">{formatDuration(settings[key] as ClassDuration)}</dd>
              </div>
            ))}
          </dl>
          {canEdit && (
            <button className="secondary w-fit" onClick={() => { setEditing(true); setMessage(""); }}>
              Cambiar tiempos
            </button>
          )}
        </section>
      )}

      {settings && editing && canEdit && (
        <form className="panel grid gap-5" onSubmit={save} noValidate>
          {FIELDS.map(({ key, label, help }) => (
            <fieldset key={key} className="grid gap-2">
              <legend className="label">{label}</legend>
              <div className="flex flex-wrap gap-3">
                <label className="sr-only" htmlFor={`${key}-value`}>{`${label}: cantidad`}</label>
                <input
                  id={`${key}-value`}
                  className="input w-32"
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  value={draft[key].value}
                  aria-invalid={Boolean(errors[key])}
                  aria-describedby={`${key}-help${errors[key] ? ` ${key}-error` : ""}`}
                  onChange={(e) => setDraft({ ...draft, [key]: { ...draft[key], value: e.target.value } })}
                />
                <label className="sr-only" htmlFor={`${key}-unit`}>{`${label}: unidad`}</label>
                <select
                  id={`${key}-unit`}
                  className="input w-40"
                  value={draft[key].unit}
                  aria-invalid={Boolean(errors[key])}
                  onChange={(e) => setDraft({ ...draft, [key]: { ...draft[key], unit: e.target.value as Unit } })}
                >
                  <option value="">Unidad</option>
                  {(Object.keys(UNIT_LABEL) as Unit[]).map((u) => (
                    <option key={u} value={u}>{UNIT_LABEL[u][1]}</option>
                  ))}
                </select>
                <span className="self-center muted">antes de la clase</span>
              </div>
              <p id={`${key}-help`} className="caption">{help}</p>
              {errors[key] && <p id={`${key}-error`} className="text-red-700">{errors[key]}</p>}
            </fieldset>
          ))}

          {example && (
            <div className="notice" aria-live="polite">
              <p className="font-semibold">Ejemplo: clase el {when(example.start)}</p>
              <ul className="mt-2 grid gap-1">
                <li>Se puede reservar desde el {when(example.opensAt)}</li>
                <li>Hasta el {when(example.closesAt)}</li>
                <li>Se puede cancelar hasta el {when(example.cancelUntil)}</li>
              </ul>
            </div>
          )}

          {configured && (
            <label className="label">
              Motivo del cambio
              <input className="input mt-2" value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={Boolean(errors.reason)} />
              {errors.reason && <span className="mt-2 block text-red-700">{errors.reason}</span>}
              <span className="caption mt-2 block font-normal">Los cambios aplican a las reservas nuevas; las reservas ya hechas se respetan.</span>
            </label>
          )}

          {errors.form && <p role="alert" className="text-red-700">{errors.form}</p>}
          <div className="flex flex-wrap gap-3">
            <button className="primary" disabled={saving}>{saving ? "Guardando…" : "Guardar tiempos"}</button>
            {configured && (
              <button type="button" className="secondary" onClick={() => { setEditing(false); setDraft(toDraft(settings)); setErrors({}); }}>
                Cancelar
              </button>
            )}
          </div>
        </form>
      )}

      {settings && !canEdit && !configured && <p className="muted">Pídele al propietario que configure estos tiempos.</p>}

      {message && <p role="status" className="notice">{message}</p>}

      <p className="caption">
        Sin lista de espera ni sanciones por no asistir. Los invitados no reservan. Las clases se programan en{" "}
        <Link className="link" href={branchHref(gymId, "clases")}>Operar › Clases</Link>.
      </p>
    </div>
  );
}
