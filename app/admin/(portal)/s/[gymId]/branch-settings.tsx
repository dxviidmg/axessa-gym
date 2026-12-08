"use client";

import Link from "next/link";
import { useState } from "react";

import { useBranch } from "../../branches";
import { useGymExperience } from "../../shell";

// Datos generales y horario de la sucursal. Antes vivían en el menú interno de la ficha
// (gym-settings.tsx). Siguen siendo vista previa hasta tener GET/PATCH de la sucursal (BE-104).
const FIELDS = ["Nombre", "Teléfono", "Calle y número", "Colonia", "Código postal", "Ciudad", "Estado"];
const DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export default function BranchSettings({ gymId, view }: { gymId: number; view: "details" | "hours" }) {
  const gym = useBranch(gymId);
  const multi = useGymExperience()?.mode === "multi";
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [allDay, setAllDay] = useState(false);
  const [message, setMessage] = useState("");
  const set = (key: string, value: string) => setDraft((d) => ({ ...d, [key]: value }));

  return (
    <div className="grid max-w-4xl gap-6">
      <div>
        <h1 className="title mb-2">{view === "details" ? "Datos de la sucursal" : "Horario general"}</h1>
        <p className="muted">
          {view === "details" ? "Nombre, dirección y contacto de esta sucursal." : "Días de operación y servicio 24/7. Los cierres van en su pestaña."}
        </p>
      </div>
      <p className="notice">Vista previa de edición: aún falta conectar la consulta y el guardado de estos datos.</p>

      {view === "details" ? (
        <section className="panel grid gap-5 sm:grid-cols-2">
          {FIELDS.map((label) => (
            <label className="label" key={label}>
              {label}
              <input
                className="input mt-2 block w-full"
                value={draft[label] ?? (label === "Nombre" ? gym?.name ?? "" : "")}
                placeholder="Por consultar"
                onChange={(e) => set(label, e.target.value)}
              />
            </label>
          ))}
        </section>
      ) : (
        <section className="panel grid gap-4">
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
            Abierto las 24 horas, todos los días
          </label>
          {!allDay &&
            DAYS.map((day) => (
              <fieldset key={day} className="border-b border-neutral-700 pb-4">
                <legend className="mb-2 font-semibold">{day}</legend>
                <div className="flex flex-wrap gap-3">
                  {["Apertura", "Cierre"].map((label) => (
                    <label key={label} className="label">
                      {label}
                      <input className="input mt-2 block" type="time" value={draft[`${day}:${label}`] ?? ""} onChange={(e) => set(`${day}:${label}`, e.target.value)} />
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
        </section>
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

      <button className="primary w-fit" onClick={() => setMessage("Vista previa revisada. No se guardó ningún cambio.")}>Revisar vista previa</button>
      {message && <p role="status" className="notice">{message}</p>}
    </div>
  );
}
