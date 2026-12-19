"use client";

import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Check, FileText, X } from "lucide-react";

import type { EnrollQuote, MemberLegalDocument } from "@/lib/api/types";
import { useAppSession } from "../../session-context";
import { type Gym, mxn, useApi } from "../use-api";

type Errors = Record<string, string>;
type Fields = { first_name: string; last_name: string; phone: string };
type Draft = Fields & { planId: number | null; accepted: boolean };

// Borrador de la inscripción en esta pestaña (docs/18 GP-UX-03): si el cobro se rechaza o el socio
// cancela el pago, al volver conserva plan, datos y aceptación y puede reintentar.
const draftKey = (gymId: number) => `gp-enroll:${gymId}`;
export const clearEnrollDraft = (gymId: number) => {
  try {
    sessionStorage.removeItem(draftKey(gymId));
  } catch {}
};
function readDraft(gymId: number): Draft | null {
  try {
    const raw = sessionStorage.getItem(draftKey(gymId));
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}

// "2026-12-29" → "29 de diciembre de 2026", sin desfase de zona horaria.
const longDate = (value: string) => {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
};

export default function EnrollForm({
  gym,
  onDone,
  paymentProblem,
}: {
  gym: Gym;
  onDone: () => Promise<void>;
  // El último intento de pago no se completó (rechazado o cancelado): ofrecer reintentar.
  paymentProblem?: boolean;
}) {
  const api = useApi();
  const { identity } = useAppSession();
  const [restored] = useState(() => (typeof window === "undefined" ? null : readDraft(gym.id)));
  // El plan que eligió en recepción (alta en mostrador) se propone si sigue a la venta.
  const suggested = gym.plans.some((p) => p.id === gym.membership?.suggested_plan_id) ? gym.membership?.suggested_plan_id ?? null : null;
  const [planId, setPlanId] = useState<number | null>(restored?.planId ?? suggested);
  const [fields, setFields] = useState<Fields | null>(restored ? { first_name: restored.first_name, last_name: restored.last_name, phone: restored.phone } : null);
  const [accepted, setAccepted] = useState(restored?.accepted ?? false);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [quote, setQuote] = useState<EnrollQuote | null>(null);
  const [quoteState, setQuoteState] = useState<"loading" | "ready" | "error">("loading");
  const [docs, setDocs] = useState<MemberLegalDocument[] | null>(null);
  const [docsError, setDocsError] = useState(false);
  const [reading, setReading] = useState<MemberLegalDocument | null>(null);

  // Precarga con lo que ya sabemos de la persona (backend /api/me/, o el proveedor de identidad si falta).
  useEffect(() => {
    if (fields) return;
    (async () => {
      const { res, body } = await api("/api/me/");
      const profile = res.ok && body ? (body as Record<string, string>) : {};
      setFields({
        first_name: profile.first_name || identity?.firstName || "",
        last_name: profile.last_name || identity?.lastName || "",
        phone: profile.phone || identity?.phone || "",
      });
    })();
  }, [api, identity, fields]);

  // Guarda el borrador en cada cambio.
  useEffect(() => {
    if (!fields) return;
    try {
      sessionStorage.setItem(draftKey(gym.id), JSON.stringify({ ...fields, planId, accepted } satisfies Draft));
    } catch {}
  }, [fields, planId, accepted, gym.id]);

  // Solo consultan; el estado se fija al recibir la respuesta.
  const fetchQuote = useCallback(
    async (id: number): Promise<EnrollQuote | null> => {
      try {
        const { res, body } = await api(`/api/plans/${id}/quote/`, { method: "POST", body: "{}" });
        return res.ok && body?.today ? (body as EnrollQuote) : null;
      } catch {
        return null;
      }
    },
    [api],
  );
  const fetchDocs = useCallback(async (): Promise<MemberLegalDocument[] | null> => {
    try {
      const { res, body } = await api(`/api/gyms/${gym.id}/legal-documents/`);
      return res.ok && Array.isArray(body) ? (body as MemberLegalDocument[]) : null;
    } catch {
      return null;
    }
  }, [api, gym.id]);

  const applyQuote = (q: EnrollQuote | null) => {
    setQuote(q);
    setQuoteState(q ? "ready" : "error");
  };
  const applyDocs = (d: MemberLegalDocument[] | null) => {
    setDocs(d);
    setDocsError(!d);
  };

  useEffect(() => {
    if (!planId) return;
    let active = true;
    fetchQuote(planId).then((q) => active && applyQuote(q));
    return () => {
      active = false;
    };
  }, [planId, fetchQuote]);
  useEffect(() => {
    if (!planId || docs) return;
    let active = true;
    fetchDocs().then((d) => active && applyDocs(d));
    return () => {
      active = false;
    };
  }, [planId, docs, fetchDocs]);

  const retryQuote = () => {
    if (!planId) return;
    setQuoteState("loading");
    void fetchQuote(planId).then(applyQuote);
  };
  const retryDocs = () => {
    setDocsError(false);
    void fetchDocs().then(applyDocs);
  };

  const choosePlan = (id: number | null) => {
    setQuote(null);
    setQuoteState("loading");
    setPlanId(id);
  };

  const plan = gym.plans.find((p) => p.id === planId);
  const contract = docs?.find((d) => d.kind === "contract");
  const privacy = docs?.find((d) => d.kind === "privacy");
  const canPay = quoteState === "ready" && Boolean(contract && privacy);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!fields) return;
    const next: Errors = {};
    if (!planId) next.plan_id = "Elige un plan.";
    if (!fields.first_name.trim()) next.first_name = "Escribe tu nombre.";
    if (!fields.last_name.trim()) next.last_name = "Escribe tus apellidos.";
    if (!/^\d{10}$/.test(fields.phone.trim())) next.phone = "El celular debe tener 10 dígitos.";
    if (!accepted) next.accepted = "Debes aceptar el contrato y el aviso de privacidad.";
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length || !canPay) return;

    setSaving(true);
    try {
      const { res, body } = await api(`/api/gyms/${gym.id}/enroll/`, {
        method: "POST",
        body: JSON.stringify({
          plan_id: planId,
          first_name: fields.first_name.trim(),
          last_name: fields.last_name.trim(),
          phone: fields.phone.trim(),
          accepted: true,
          accepted_documents: { contract: contract?.version, privacy: privacy?.version },
        }),
      });
      // Stripe guarda la tarjeta y cobra; la membresia se crea al volver, no antes.
      if (res.ok && body?.url) {
        window.location.href = body.url;
        return;
      }
      if (res.status === 409) {
        setFormError(body?.message ?? "No pudimos continuar.");
        clearEnrollDraft(gym.id);
        return await onDone();
      }
      if (res.status === 400 && body?.detail?.fields) {
        const fields: Record<string, string | string[]> = body.detail.fields;
        setErrors(Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])));
      }
      else setFormError("No pudimos crear tu membresía. Intenta de nuevo.");
    } catch {
      setFormError("No pudimos crear tu membresía. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  if (!plan)
    return (
      <section aria-label="Encuentra tu plan">
        <p className="mb-2 text-xs font-bold uppercase tracking-widest text-neutral-400">Inscripción · Paso 1 de 2</p>
        <h2 className="mb-4 font-display text-4xl font-semibold">Encuentra tu plan</h2>
        <div className="grid gap-4">
          {gym.plans.map((option) => (
            <article key={option.id} className="flex flex-col rounded-xl border border-neutral-700 p-4">
              <h3 className="font-display text-2xl">{option.name}</h3>
              <p className="my-3 text-xl font-bold">
                {mxn(option.monthly_price)} <span className="text-sm font-normal leading-relaxed text-neutral-300">MXN al mes</span>
              </p>
              <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm text-neutral-200">
                <dt>Inscripción (una vez)</dt>
                <dd className="text-right">{mxn(gym.enrollment_fee)}</dd>
                <dt>Mantenimiento anual</dt>
                <dd className="text-right">{mxn(gym.maintenance_fee)}</dd>
              </dl>
              <ul className="my-4 grow space-y-2">
                {option.benefits.map((benefit) => (
                  <li key={benefit} className="flex items-start gap-2 text-sm leading-relaxed text-neutral-300">
                    <Check size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                    {benefit}
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => choosePlan(option.id)} className="primary w-full">
                Elegir {option.name}
              </button>
            </article>
          ))}
        </div>
      </section>
    );

  return (
    <form onSubmit={submit} noValidate className="grid gap-[9px]">
      <p className="mb-0 text-xs font-bold uppercase tracking-widest text-neutral-400">Inscripción · Paso 2 de 2</p>

      {paymentProblem && (
        <p role="status" className="notice mb-2">
          Conservamos tu plan y tus datos. Revisa tu tarjeta y vuelve a intentar el pago, o cambia de plan.
        </p>
      )}

      <div className="flex items-center justify-between gap-3 rounded-lg border border-neutral-700 p-4">
        <span>
          <span className="block font-display text-2xl">{plan.name}</span>
          <span className="text-sm text-neutral-300">{mxn(plan.monthly_price)} MXN al mes</span>
        </span>
        <button type="button" onClick={() => choosePlan(null)} className="secondary shrink-0">
          Cambiar plan
        </button>
      </div>

      <h2 className="mt-2 font-display text-4xl font-semibold">Tus datos</h2>
      {(
        [
          ["first_name", "Nombre(s)", "Tu nombre", "given-name", "text"],
          ["last_name", "Apellidos", "Tus apellidos", "family-name", "text"],
          ["phone", "Celular", "10 dígitos", "tel-national", "tel"],
        ] as const
      ).map(([name, label, placeholder, autoComplete, type]) => (
        <div key={name} className="grid gap-[9px]">
          <label htmlFor={name} className="label">
            {label}
          </label>
          <input
            id={name}
            name={name}
            value={fields?.[name] ?? ""}
            disabled={!fields}
            onChange={(e) => fields && setFields({ ...fields, [name]: e.target.value })}
            type={type}
            inputMode={type === "tel" ? "numeric" : undefined}
            autoComplete={autoComplete}
            placeholder={placeholder}
            aria-invalid={Boolean(errors[name])}
            aria-describedby={errors[name] ? `${name}-error` : undefined}
            className="input"
          />
          {errors[name] && <p id={`${name}-error`} className="error">{errors[name]}</p>}
        </div>
      ))}

      <section className="mt-4 card" aria-labelledby="summary-title">
        <h2 id="summary-title" className="mb-3 font-display text-[1.75rem] font-medium">Resumen de pagos</h2>
        {quoteState === "loading" && <p className="text-neutral-300" role="status">Calculando tus pagos…</p>}
        {quoteState === "error" && (
          <div role="alert" className="grid gap-3">
            <p>No pudimos calcular tus pagos. Para continuar necesitas ver cuánto pagas hoy y después.</p>
            <button type="button" className="secondary w-full" onClick={retryQuote}>Reintentar</button>
          </div>
        )}
        {quote && quoteState === "ready" && (
          <>
            <h3 className="text-sm font-bold uppercase tracking-widest text-neutral-300">Hoy</h3>
            <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-2">
              {quote.today.map((line) => (
                <div key={line.label} className="contents">
                  <dt>
                    {line.label}
                    {line.note && <span className="block text-sm text-neutral-300">{line.note}</span>}
                  </dt>
                  <dd className="text-right">{mxn(line.amount)}</dd>
                </div>
              ))}
              <dt className="border-t border-neutral-700 pt-2 text-lg font-bold">Total hoy</dt>
              <dd className="border-t border-neutral-700 pt-2 text-right text-lg font-bold">{mxn(quote.total_today)}</dd>
            </dl>
            {quote.upcoming.length > 0 && (
              <>
                <h3 className="mt-5 text-sm font-bold uppercase tracking-widest text-neutral-300">Después</h3>
                <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-3">
                  {quote.upcoming.map((line) => (
                    <div key={line.label} className="contents">
                      <dt>
                        {line.label}
                        <span className="block text-sm text-neutral-300">
                          {line.date ? longDate(line.date) : "Fecha por confirmar"}
                          {line.note ? ` · ${line.note}` : ""}
                        </span>
                      </dt>
                      <dd className="text-right">{mxn(line.amount)}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
            <p className="mt-4 text-sm text-neutral-300">
              Al continuar guardas tu tarjeta en Stripe y se hace el cobro de hoy. Tu membresía se crea cuando el cobro se completa.
            </p>
          </>
        )}
      </section>

      <fieldset className="mt-3 grid gap-3">
        <legend className="mb-2 font-bold">Antes de pagar</legend>
        {docsError ? (
          <div role="alert" className="grid gap-2">
            <p>No pudimos cargar el contrato y el aviso de privacidad.</p>
            <button type="button" className="secondary w-full" onClick={retryDocs}>Reintentar</button>
          </div>
        ) : !docs ? (
          <p className="text-neutral-300" role="status">Cargando documentos…</p>
        ) : !contract || !privacy ? (
          // Sin contrato o aviso publicados no se puede pagar: se dice por qué en vez de solo bloquear el botón.
          <p role="alert" className="notice">
            Este gimnasio todavía no publica su {!contract && !privacy ? "contrato ni su aviso de privacidad" : !contract ? "contrato" : "aviso de privacidad"},
            así que aún no puedes pagar. Avísale a recepción; en cuanto lo publiquen podrás continuar.
          </p>
        ) : (
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            {[contract, privacy].map(
              (doc) =>
                doc && (
                  <button key={doc.kind} type="button" className="inline-flex min-h-11 items-center gap-2 font-bold underline underline-offset-4" onClick={() => setReading(doc)}>
                    <FileText size={16} aria-hidden />
                    Leer {doc.kind === "contract" ? "contrato" : "aviso de privacidad"}
                  </button>
                ),
            )}
          </div>
        )}
        <label className="flex items-start gap-3 text-[0.95rem]">
          <input
            type="checkbox"
            name="accepted"
            className="mt-1 size-5 accent-white"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            aria-describedby={errors.accepted ? "accepted-error" : undefined}
          />
          <span>
            Leí y acepto el contrato{contract ? ` (versión ${contract.version})` : ""} y el aviso de privacidad{privacy ? ` (versión ${privacy.version})` : ""}.
          </span>
        </label>
        {errors.accepted && <p id="accepted-error" className="error">{errors.accepted}</p>}
      </fieldset>

      {formError && (
        <p role="alert" className="error">
          {formError}
        </p>
      )}

      <button type="submit" disabled={saving || !canPay || !fields} className="primary mt-2 w-full">
        {saving ? "Preparando pago…" : paymentProblem ? "Reintentar pago" : "Continuar a pago"}
      </button>

      {reading && <DocumentDialog doc={reading} onClose={() => setReading(null)} />}
    </form>
  );
}

// Lectura del documento sin salir del formulario: al cerrar, todo sigue igual.
function DocumentDialog({ doc, onClose }: { doc: MemberLegalDocument; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  // Sin cleanup que cierre: cerrar dispara onClose, y en desarrollo el efecto se monta dos veces.
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="doc-title"
      className="m-auto max-h-[85svh] w-[min(92vw,480px)] overflow-hidden rounded-2xl border border-neutral-700 bg-neutral-950 p-0 text-white backdrop:bg-black/70"
    >
      <div className="flex max-h-[85svh] flex-col">
        <header className="flex items-start justify-between gap-3 border-b border-neutral-700 p-5">
          <div>
            <h2 id="doc-title" className="font-display text-2xl">{doc.title}</h2>
            <p className="text-sm text-neutral-300">
              Versión {doc.version} · publicada el {new Date(doc.published_at).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" })}
            </p>
          </div>
          <button type="button" className="inline-grid size-11 shrink-0 place-items-center rounded-lg border border-neutral-500" aria-label="Cerrar documento" onClick={onClose}>
            <X size={18} aria-hidden />
          </button>
        </header>
        <div className="grid gap-4 overflow-y-auto p-5">
          {doc.sections.map((s) => (
            <section key={s.heading}>
              <h3 className="mb-1 font-bold">{s.heading}</h3>
              <p className="leading-relaxed text-neutral-200">{s.body}</p>
            </section>
          ))}
        </div>
        <footer className="border-t border-neutral-700 p-4">
          <button type="button" className="primary w-full" onClick={onClose}>Volver a mi inscripción</button>
        </footer>
      </div>
    </dialog>
  );
}
