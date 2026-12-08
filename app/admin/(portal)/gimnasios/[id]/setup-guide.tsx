"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, Circle, CircleAlert, CircleSlash, RefreshCw, Wrench } from "lucide-react";

import type { ApiError, GymSetup, SetupStep } from "@/lib/api/types";
import { visibleSetupSteps, nextStep, STATUS_LABEL, STEP_INFO, stepHref } from "@/lib/setup-steps";
import { useStaffApi } from "../../../staff-api";

type Load = { setup: GymSetup | null; error: string | null; loading: boolean };

// Estado de la guía de configuración (GET /api/staff/gyms/{id}/setup/). Lo calcula el servidor.
export function useGymSetup(gymId: number) {
  const api = useStaffApi();
  const [state, setState] = useState<Load>({ setup: null, error: null, loading: true });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    api<GymSetup & ApiError>(`staff/gyms/${gymId}/setup/`)
      .then(({ res, body }) => {
        if (!current) return;
        if (res.ok && body) return setState({ setup: body, error: null, loading: false });
        setState({
          setup: null,
          loading: false,
          error:
            res.status === 403
              ? "Tu rol no permite configurar esta sucursal."
              : res.status === 404
                ? "La guía de configuración aún no está disponible para esta sucursal."
                : body?.message ?? "No pudimos consultar la configuración. Intenta de nuevo.",
        });
      })
      .catch(() => {
        if (current) setState({ setup: null, loading: false, error: "No pudimos consultar la configuración. Intenta de nuevo." });
      });
    return () => {
      current = false;
    };
  }, [api, gymId, attempt]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  const replace = useCallback((setup: GymSetup) => setState({ setup, error: null, loading: false }), []);
  return { ...state, reload, replace };
}

const STATUS_ICON = {
  pending: Circle,
  complete: CheckCircle2,
  needs_review: CircleAlert,
  skipped: CircleSlash,
  managed_by_axessa: Wrench,
} as const;

export default function SetupGuide({
  gymId,
  setup,
  error,
  loading,
  reload,
  replace,
}: ReturnType<typeof useGymSetup> & { gymId: number }) {
  if (loading) return <p className="muted" role="status">Consultando la configuración…</p>;
  if (error || !setup)
    return (
      <div className="panel grid gap-4">
        <p role="alert">{error}</p>
        <button type="button" className="secondary w-fit" onClick={reload}>
          Reintentar
        </button>
      </div>
    );

  if (setup.state === "active")
    return (
      <section className="panel flex flex-wrap items-center justify-between gap-4" aria-label="Estado de la sucursal">
        <div>
          <p className="eyebrow mb-2">Configuración inicial</p>
          <h2 className="text-2xl">Tu sucursal está activa</h2>
          <p className="muted mt-2">Ya puede vender y recibir a sus socios. Puedes seguir ajustando cada sección cuando lo necesites.</p>
        </div>
        <span className="badge">
          <CheckCircle2 size={14} aria-hidden /> Activa
        </span>
      </section>
    );

  const visible = visibleSetupSteps(setup.steps);
  const next = nextStep(visible);
  const required = visible.filter(step => step.required);
  const done = required.filter(step => step.status === "complete" || step.status === "skipped").length;
  const percent = required.length ? Math.round(done / required.length * 100) : 0;
  const others = visible.filter(step => !step.required);
  // Obligatorios abiertos que no se configuran en el portal (por ejemplo, pagos).
  const blocking = required.filter((step) => step.status === "pending" || step.status === "needs_review");

  return (
    <div className="grid gap-6">
      <section className="panel grid gap-5" aria-labelledby="setup-title">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="eyebrow mb-2">Configuración inicial</p>
            <h2 id="setup-title" className="text-2xl">
              Prepara tu gimnasio
            </h2>
            <p className="muted mt-2">Completa los pasos obligatorios y activa tu sucursal. Mientras está en borrador no vende ni abre puertas.</p>
          </div>
          <span className="badge">Borrador</span>
        </div>
        <div>
          <p className="label mb-2">
            {done} de {required.length} pasos obligatorios
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-neutral-900" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label="Avance de la configuración">
            <div className="h-full rounded-full bg-white" style={{ width: `${percent}%` }} />
          </div>
        </div>
        {setup.can_activate ? (
          <Activate gymId={gymId} onDone={replace} />
        ) : next?.required ? (
          <StepAction step={next} gymId={gymId} primary label={`Continuar: ${STEP_INFO[next.key].title}`} />
        ) : (
          blocking.length > 0 && (
            <p className="notice">
              Para activar falta: {blocking.map((step) => STEP_INFO[step.key].title).join(", ")}. Revísalo en la lista de abajo.
            </p>
          )
        )}
      </section>

      <StepList title="Obligatorios para activar" steps={required} gymId={gymId} onChange={replace} reload={reload} offset={0} />
      <StepList title="Recomendados y a cargo de Axessa" steps={others} gymId={gymId} onChange={replace} reload={reload} offset={required.length} />
    </div>
  );
}

function StepList({
  title,
  steps,
  gymId,
  onChange,
  reload,
  offset,
}: {
  title: string;
  steps: SetupStep[];
  gymId: number;
  onChange: (setup: GymSetup) => void;
  reload: () => void;
  offset: number;
}) {
  if (!steps.length) return null;
  return (
    <section aria-label={title} className="grid gap-3">
      <h3 className="eyebrow">{title}</h3>
      <ol className="grid gap-3">
        {steps.map((step, index) => {
          const info = STEP_INFO[step.key];
          const Icon = STATUS_ICON[step.status];
          const open = step.status === "pending" || step.status === "needs_review";
          return (
            <li key={step.key} className="card grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
              <span className="admin-avatar" aria-hidden>
                {offset + index + 1}
              </span>
              <div className="min-w-0">
                <p className="font-bold">{info.title}</p>
                <p className="caption mt-1">{step.pending_reason ?? info.text}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                <span className="badge">
                  <Icon size={14} aria-hidden /> {STATUS_LABEL[step.status]}
                </span>
                {step.key === "payments" && open ? (
                  <Payments step={step} gymId={gymId} onChange={onChange} reload={reload} />
                ) : (
                  open && <StepAction step={step} gymId={gymId} label={step.status === "needs_review" ? "Revisar" : "Configurar"} />
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function StepAction({
  step,
  gymId,
  label,
  primary = false,
}: {
  step: SetupStep;
  gymId: number;
  label: string;
  primary?: boolean;
}) {
  const target = STEP_INFO[step.key].target;
  const href = stepHref(target, gymId);
  const className = `${primary ? "primary" : "secondary"} w-fit`;
  if (href)
    return (
      <Link href={href} className={className}>
        {label}
        <ArrowRight size={16} aria-hidden />
      </Link>
    );
  return null;
}

// Pagos: las llaves las carga Axessa en Django. El owner vuelve a consultar o lo omite con motivo.
function Payments({ step, gymId, onChange, reload }: { step: SetupStep; gymId: number; onChange: (setup: GymSetup) => void; reload: () => void }) {
  const api = useStaffApi();
  const [skipping, setSkipping] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function skip(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const { res, body } = await api<GymSetup & ApiError>(`staff/gyms/${gymId}/setup/payments/skip/`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      });
      if (!res.ok || !body) return setError(body?.message ?? "No pudimos omitir el paso. Intenta de nuevo.");
      onChange(body);
    } catch {
      setError("No pudimos omitir el paso. Intenta de nuevo.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="secondary" onClick={reload}>
          <RefreshCw size={16} aria-hidden />
          Volver a verificar
        </button>
        {step.skippable && !skipping && (
          <button type="button" className="quiet" onClick={() => setSkipping(true)}>
            Omitir por ahora
          </button>
        )}
      </div>
      {skipping && (
        <form onSubmit={skip} className="grid gap-2 sm:min-w-80">
          <p className="caption">Sin pagos configurados la sucursal se activa, pero no podrá cobrar inscripciones ni mensualidades en línea.</p>
          <label className="label" htmlFor="skip-reason">
            Motivo
          </label>
          <input id="skip-reason" className="input" required value={reason} onChange={(event) => setReason(event.target.value)} />
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button className="primary" disabled={pending}>
              {pending ? "Omitiendo…" : "Omitir pagos"}
            </button>
            <button type="button" className="secondary" onClick={() => setSkipping(false)}>
              Cancelar
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function Activate({ gymId, onDone }: { gymId: number; onDone: (setup: GymSetup) => void }) {
  const api = useStaffApi();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function activate() {
    setPending(true);
    setError(null);
    try {
      const { res, body } = await api<GymSetup & ApiError>(`staff/gyms/${gymId}/activate/`, { method: "POST" });
      if (res.ok && body) return onDone(body);
      setError(body?.message ?? "No pudimos activar la sucursal. Intenta de nuevo.");
    } catch {
      setError("No pudimos activar la sucursal. Intenta de nuevo.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-3">
      <p className="notice">Completaste los pasos obligatorios. Puedes activar tu sucursal.</p>
      {!confirming ? (
        <button type="button" className="primary w-fit" onClick={() => setConfirming(true)}>
          Activar sucursal
        </button>
      ) : (
        <div className="grid gap-3">
          <p>Al activarla, la sucursal empieza a vender y sus socios podrán generar su acceso. ¿Continuar?</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="primary" disabled={pending} onClick={() => void activate()}>
              {pending ? "Activando…" : "Sí, activar"}
            </button>
            <button type="button" className="secondary" disabled={pending} onClick={() => setConfirming(false)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  );
}
