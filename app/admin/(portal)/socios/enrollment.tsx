"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Clock3 } from "lucide-react";

import { branchHref } from "@/lib/navigation";

// Nueva inscripción en mostrador (vista previa, ADM-101). Doc 15 §10:
// - NAV-02: el avance se guarda como borrador de esta pestaña del navegador (sessionStorage) por
//   sucursal: si cambias de pestaña, de sucursal o de ruta, al volver se recupera. "Salir de
//   inscripción" pide confirmar si hay datos.
// - NAV-03: al terminar, salida explícita al directorio. No se inventa un socio ni un ID.

type Draft = { step: number; data: Record<string, string>; consent: boolean; paid: boolean };
const EMPTY: Draft = { step: 0, data: {}, consent: false, paid: false };
const STAGES = ["Correo", "Datos", "Privacidad", "Identidad", "Plan", "Pago"];
const key = (gymId: string) => `admin-enrollment-draft:${gymId}`;

function load(gymId: string): Draft | null {
  try {
    const raw = sessionStorage.getItem(key(gymId));
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as Draft) } : null;
  } catch {
    return null;
  }
}
function store(gymId: string, draft: Draft | null) {
  try {
    if (draft) sessionStorage.setItem(key(gymId), JSON.stringify(draft));
    else sessionStorage.removeItem(key(gymId));
  } catch {}
}
const hasData = (d: Draft) => d.step > 0 || Object.values(d.data).some((v) => v.trim()) || d.consent;

export default function AssistedEnrollment({ gymId }: { gymId: string }) {
  const router = useRouter();
  const [restored] = useState(() => (typeof window === "undefined" ? null : load(gymId)));
  const [draft, setDraftState] = useState<Draft>(restored ?? EMPTY);
  const [confirmExit, setConfirmExit] = useState(false);
  const directory = /^\d+$/.test(gymId) ? branchHref(gymId, "socios") : "/admin";
  const { step, data, consent, paid } = draft;

  const setDraft = (next: Draft) => {
    setDraftState(next);
    store(gymId, hasData(next) && !next.paid ? next : null);
  };
  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch });
  const exit = () => {
    store(gymId, null);
    router.push(directory);
  };

  return (
    <section className="panel grid max-w-3xl gap-4">
      {restored && hasData(restored) && !paid && (
        <p role="status" className="notice">
          Recuperamos la inscripción que dejaste a medias.{" "}
          <button type="button" className="tertiary" onClick={() => setDraft(EMPTY)}>
            Empezar de nuevo
          </button>
        </p>
      )}
      <ol className="flex flex-wrap gap-3" aria-label="Pasos de la inscripción">
        {STAGES.map((stage, i) => (
          <li className="badge" key={stage} aria-current={step === i ? "step" : undefined}>
            {i + 1}. {stage}
          </li>
        ))}
      </ol>
      <h3 className="font-display text-2xl">{STAGES[step]}</h3>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          set({ step: Math.min(step + 1, 5) });
        }}
      >
        {step === 0 && (
          <>
            <label className="label">
              Correo del cliente
              <input type="email" required className="input mt-2 mb-4" value={data.email ?? ""} onChange={(e) => set({ data: { ...data, email: e.target.value } })} />
            </label>
            <p className="caption mb-3">No se envía ningún código. Para recorrer la demo introduce 123456.</p>
            <label className="label">
              Código dictado por el cliente
              <input required pattern="123456" title="Código de demostración: 123456" className="input mt-2" value={data.code ?? ""} onChange={(e) => set({ data: { ...data, code: e.target.value } })} />
            </label>
          </>
        )}
        {step === 1 && (
          <div className="grid gap-4">
            {["Nombre", "Apellidos", "Teléfono"].map((label) => (
              <label className="label" key={label}>
                {label}
                <input required className="input mt-2" value={data[label] ?? ""} onChange={(e) => set({ data: { ...data, [label]: e.target.value } })} />
              </label>
            ))}
          </div>
        )}
        {step === 2 && (
          <>
            <p className="notice mb-4">El aviso legal debe llegar versionado del backend. Este texto no sustituye el documento real.</p>
            <label className="flex items-center gap-3">
              <input type="checkbox" required checked={consent} onChange={(e) => set({ consent: e.target.checked })} />
              Simular aceptación del aviso por el cliente
            </label>
          </>
        )}
        {step === 3 && (
          <p className="notice">
            Captura de identificación y foto: se reutilizará el flujo existente cuando la API devuelva el ID del alta asistida y la evidencia de consentimiento. No captures documentos reales en esta demo.
          </p>
        )}
        {step === 4 && (
          <label className="label">
            Plan de demostración
            <select required className="input mt-2" value={data.plan ?? ""} onChange={(e) => set({ data: { ...data, plan: e.target.value } })}>
              <option value="">Selecciona</option>
              <option>Mensual (demo)</option>
              <option>10 visitas (demo)</option>
              <option>Pase de día · 1 visita (demo)</option>
            </select>
          </label>
        )}
        {step === 5 && (
          <div>
            <Clock3 size={32} aria-hidden />
            <h4 className="mt-3 text-xl font-semibold">{paid ? "Pago simulado confirmado" : "Esperando pago · simulación"}</h4>
            <p className="muted my-4">
              {paid
                ? "En producción el servidor crearía al socio y lo verías en el directorio. Esta demo no crea ningún socio."
                : "La API proporcionará el QR y la liga de checkout y notificará el pago. No se inventa un QR de pago ni se envía correo."}
            </p>
            {!paid && (
              <button type="button" className="secondary" onClick={() => set({ paid: true })}>
                <Check size={16} aria-hidden />
                Simular confirmación de pago
              </button>
            )}
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          {step > 0 && !paid && (
            <button type="button" className="secondary" onClick={() => set({ step: step - 1 })}>
              Anterior
            </button>
          )}
          {step < 5 && <button className="primary">Continuar</button>}
          {paid ? (
            <Link href={directory} className="primary" onClick={() => store(gymId, null)}>
              Terminar y volver al directorio
            </Link>
          ) : (
            <button type="button" className="quiet ml-auto" onClick={() => (hasData(draft) ? setConfirmExit(true) : exit())}>
              Salir de inscripción
            </button>
          )}
        </div>
      </form>

      {confirmExit && (
        <div role="alert" className="notice grid gap-3">
          <p>Si sales, se borran los datos capturados de esta inscripción. No se creó ningún socio.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="danger" onClick={exit}>Sí, salir y borrar</button>
            <button type="button" className="secondary" onClick={() => setConfirmExit(false)}>Seguir inscribiendo</button>
          </div>
        </div>
      )}
    </section>
  );
}
