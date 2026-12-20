"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

import type { ApiError, GymDetails, GymUpdate } from "@/lib/api/types";
import { useBranches } from "../../branches";
import { useGymExperience } from "../../shell";
import { useStaffApi } from "../../../staff-api";
import AppIconSettings from "./app-icon-settings";

// Datos generales y horario de la sucursal (GET/PATCH /api/staff/gyms/{id}/, BE-104).
// Solo el owner edita; gerente, recepción y superadmin consultan. La zona horaria no se cambia.

type AddressKey = keyof GymDetails["address"];
type Day = GymDetails["schedule"]["days"][number];
type Errors = Record<string, string>;

const ADDRESS: { key: AddressKey; label: string; inputMode?: "numeric" }[] = [
  { key: "street", label: "Calle" },
  { key: "number", label: "Número exterior" },
  { key: "neighborhood", label: "Colonia" },
  { key: "postal_code", label: "Código postal", inputMode: "numeric" },
  { key: "city", label: "Ciudad" },
  { key: "state", label: "Estado" },
];
const DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

// La semana completa para editar: los días que no vienen se muestran cerrados.
const fullWeek = (days: Day[]): Day[] =>
  DAYS.map((_, i) => days.find((d) => d.weekday === i + 1) ?? { weekday: i + 1, closed: true, opens: null, closes: null });

const firstMessages = (body: ApiError | null): Errors => {
  const fields = (body?.detail as { fields?: Record<string, string[] | string> } | null | undefined)?.fields ?? {};
  return Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
};

export default function BranchSettings({ gymId, view, canEdit }: { gymId: number; view: "details" | "hours"; canEdit: boolean }) {
  const api = useStaffApi();
  const { reload: reloadBranches } = useBranches();
  const multi = useGymExperience()?.mode === "multi";
  const [gym, setGym] = useState<GymDetails | null>(null);
  const [loadError, setLoadError] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState<GymDetails["address"] | null>(null);
  const [allDay, setAllDay] = useState(false);
  const [week, setWeek] = useState<Day[]>(fullWeek([]));
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const fill = (g: GymDetails) => {
    setGym(g);
    setName(g.name);
    setPhone(g.phone);
    setAddress(g.address);
    setAllDay(g.schedule.open_24h);
    setWeek(fullWeek(g.schedule.days));
  };

  useEffect(() => {
    let active = true;
    api<GymDetails & ApiError>(`staff/gyms/${gymId}/`)
      .then(({ res, body }) => {
        if (!active) return;
        if (!res.ok || !body) return setLoadError(body?.message ?? "No pudimos consultar los datos de la sucursal.");
        fill(body);
      })
      .catch(() => active && setLoadError("No pudimos consultar los datos de la sucursal. Revisa tu conexión."));
    return () => {
      active = false;
    };
  }, [api, gymId]);

  const setDay = (weekday: number, patch: Partial<Day>) =>
    setWeek((w) => w.map((d) => (d.weekday === weekday ? { ...d, ...patch } : d)));

  // Solo se manda lo que cambió; la dirección y el horario van completos.
  const buildInput = (): GymUpdate => {
    if (!gym || !address) return {};
    if (view === "hours") {
      return {
        schedule: allDay
          ? { open_24h: true, days: [] }
          : { open_24h: false, days: week.map((d) => (d.closed ? { ...d, opens: null, closes: null } : d)) },
      };
    }
    const input: GymUpdate = {};
    if (name.trim() !== gym.name) input.name = name.trim();
    if (phone !== gym.phone) input.phone = phone;
    if (ADDRESS.some(({ key }) => address[key] !== gym.address[key])) input.address = address;
    return input;
  };

  const validate = (input: GymUpdate): Errors => {
    const out: Errors = {};
    if (input.name !== undefined && !input.name) out.name = "Escribe el nombre de la sucursal.";
    if (input.phone !== undefined && !/^\d{10}$/.test(input.phone)) out.phone = "Usa 10 dígitos, sin espacios.";
    if (input.address) {
      ADDRESS.forEach(({ key, label }) => {
        if (!input.address![key].trim()) out[`address.${key}`] = `Escribe ${label.toLowerCase()}.`;
      });
      if (!/^\d{5}$/.test(input.address.postal_code)) out["address.postal_code"] = "Usa 5 dígitos.";
    }
    input.schedule?.days.forEach((d, i) => {
      if (d.closed) return;
      if (!d.opens) out[`schedule.days.${i}.opens`] = "Indica la apertura.";
      if (!d.closes) out[`schedule.days.${i}.closes`] = "Indica el cierre.";
      else if (d.opens && d.closes <= d.opens) out[`schedule.days.${i}.closes`] = "Debe ser posterior a la apertura.";
    });
    if (input.schedule && !input.schedule.open_24h && input.schedule.days.every((d) => d.closed))
      out.schedule = "Abre al menos un día o marca 24 horas.";
    return out;
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setMessage("");
    const input = buildInput();
    if (!Object.keys(input).length) return setMessage("No hay cambios que guardar.");
    const local = validate(input);
    setErrors(local);
    if (Object.keys(local).length) return;
    setSaving(true);
    try {
      const { res, body } = await api<GymDetails & ApiError>(`staff/gyms/${gymId}/`, { method: "PATCH", body: JSON.stringify(input) });
      if (!res.ok || !body) {
        const fields = firstMessages(body);
        return setErrors({ ...fields, form: body?.message ?? "No pudimos guardar los cambios." });
      }
      fill(body);
      setErrors({});
      setMessage(view === "hours" ? "Horario guardado." : "Datos guardados.");
      if (input.name) reloadBranches(); // el selector y el menú muestran el nombre nuevo
    } catch {
      setErrors({ form: "No pudimos guardar los cambios. Revisa tu conexión." });
    } finally {
      setSaving(false);
    }
  };

  const error = (key: string) =>
    errors[key] ? <span className="mt-1 block text-sm text-red-400" id={`${key}-error`}>{errors[key]}</span> : null;
  const described = (key: string) => (errors[key] ? `${key}-error` : undefined);

  return (
    <div className="grid max-w-4xl gap-6">
      <div>
        <h1 className="title mb-2">{view === "details" ? "Datos de la sucursal" : "Horario general"}</h1>
        <p className="muted">
          {view === "details" ? "Nombre, dirección y contacto de esta sucursal." : "Días de operación y servicio 24/7. Los cierres van en su pestaña."}
        </p>
      </div>

      {loadError && <p role="alert" className="notice">{loadError}</p>}
      {!gym && !loadError && <p role="status" className="muted">Cargando…</p>}
      {gym && !canEdit && <p className="notice">Solo el propietario puede editar estos datos.</p>}

      {gym && address && (
        <form onSubmit={save} className="grid gap-6" noValidate>
          {view === "details" ? (
            <section className="panel grid gap-5 sm:grid-cols-2">
              <label className="label">
                Nombre
                <input className="input mt-2 block w-full" value={name} disabled={!canEdit} maxLength={160}
                  aria-invalid={!!errors.name} aria-describedby={described("name")} onChange={(e) => setName(e.target.value)} />
                {error("name")}
              </label>
              <label className="label">
                Teléfono
                <input className="input mt-2 block w-full" value={phone} disabled={!canEdit} inputMode="numeric" maxLength={10}
                  placeholder="10 dígitos" aria-invalid={!!errors.phone} aria-describedby={described("phone")}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))} />
                {error("phone")}
              </label>
              {ADDRESS.map(({ key, label, inputMode }) => {
                const k = `address.${key}`;
                return (
                  <label className="label" key={key}>
                    {label}
                    <input className="input mt-2 block w-full" value={address[key]} disabled={!canEdit} inputMode={inputMode}
                      maxLength={key === "postal_code" ? 5 : undefined} aria-invalid={!!errors[k]} aria-describedby={described(k)}
                      onChange={(e) => setAddress({ ...address, [key]: key === "postal_code" ? e.target.value.replace(/\D/g, "") : e.target.value })} />
                    {error(k)}
                  </label>
                );
              })}
              <p className="muted sm:col-span-2">Zona horaria: {gym.timezone}. No se cambia después de crear la sucursal.</p>
            </section>
          ) : (
            <section className="panel grid gap-4">
              <label className="flex min-h-11 items-center gap-3">
                <input type="checkbox" checked={allDay} disabled={!canEdit} onChange={(e) => setAllDay(e.target.checked)} />
                Abierto las 24 horas, todos los días
              </label>
              {!allDay &&
                week.map((d, i) => (
                  <fieldset key={d.weekday} className="border-b border-neutral-700 pb-4">
                    <legend className="mb-2 font-semibold">{DAYS[i]}</legend>
                    <div className="flex flex-wrap items-end gap-3">
                      <label className="flex min-h-11 items-center gap-2">
                        <input type="checkbox" checked={d.closed} disabled={!canEdit}
                          onChange={(e) => setDay(d.weekday, e.target.checked ? { closed: true } : { closed: false, opens: d.opens ?? "06:00", closes: d.closes ?? "22:00" })} />
                        Cerrado
                      </label>
                      {!d.closed &&
                        (["opens", "closes"] as const).map((f) => {
                          const k = `schedule.days.${i}.${f}`;
                          return (
                            <label key={f} className="label">
                              {f === "opens" ? "Apertura" : "Cierre"}
                              <input className="input mt-2 block" type="time" value={d[f] ?? ""} disabled={!canEdit}
                                aria-invalid={!!errors[k]} aria-describedby={described(k)}
                                onChange={(e) => setDay(d.weekday, { [f]: e.target.value || null })} />
                              {error(k)}
                            </label>
                          );
                        })}
                    </div>
                  </fieldset>
                ))}
              {error("schedule")}
            </section>
          )}

          {canEdit && (
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" className="primary w-fit" disabled={saving}>{saving ? "Guardando…" : "Guardar cambios"}</button>
              {errors.form && <p role="alert" className="notice">{errors.form}</p>}
              {message && <p role="status" className="notice">{message}</p>}
            </div>
          )}
        </form>
      )}

      {view === "details" && (
        <section className="panel grid gap-2" aria-labelledby="payments-title">
          <h2 id="payments-title" className="text-xl font-bold">Pagos</h2>
          <p className="muted">
            {multi
              ? "Esta sucursal cobra con la cuenta de la cadena o con una cuenta propia. La conexión con Stripe sigue pendiente de decisión (D-51)."
              : "Tu sucursal cobra con la cuenta de Stripe de tu organización. La conexión sigue pendiente de decisión (D-51)."}
          </p>
          <Link href="/admin/organizacion/pagos" className="quiet w-fit">Ver pagos de la organización</Link>
        </section>
      )}

      {view === "details" && <AppIconSettings gymId={gymId} canEdit={canEdit} />}
    </div>
  );
}
