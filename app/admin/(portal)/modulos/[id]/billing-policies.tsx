"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Pencil, Plus } from "lucide-react";
import type { ApiError, BillingPolicy, BillingPolicyInput } from "@/lib/api/types";
import {
  EMPTY_FORM,
  FAILURE_MODE,
  KIND_INFO,
  PENALTY,
  RECONNECTION,
  summary,
  TERM_END,
  toForm,
  toInput,
  validatePolicy,
  type PolicyForm,
} from "@/lib/billing-policies";
import { useStaffApi } from "../../../staff-api";
// Políticas de cobro de la sucursal (D-54, RN-83, RN-84; ADM-303).
// Contrato: GET/POST /api/staff/gyms/{id}/billing-policies/ y PUT .../{policy_id}/.
export default function BillingPolicies({ gymId, canEdit }: { gymId: number; canEdit: boolean }) {
  const api = useStaffApi();
  const [policies, setPolicies] = useState<BillingPolicy[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // null = lista; "new" = creando; un número = editando esa política.
  const [editing, setEditing] = useState<"new" | number | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    api<BillingPolicy[] & ApiError>(`staff/gyms/${gymId}/billing-policies/`)
      .then(({ res, body }) => {
        if (!current) return;
        if (res.ok && Array.isArray(body)) {
          setPolicies(body);
          setLoadError(null);
        } else
          setLoadError(
            res.status === 403
              ? "Tu rol no permite ver las políticas de cobro."
              : res.status === 404
                ? "Las políticas de cobro aún no están disponibles en el servidor."
                : (body?.message ?? "No pudimos consultar las políticas. Intenta de nuevo."),
          );
      })
      .catch(() => current && setLoadError("No pudimos consultar las políticas. Intenta de nuevo."));
    return () => {
      current = false;
    };
  }, [api, gymId, attempt]);
  const done = useCallback((policy: BillingPolicy, created: boolean) => {
    setPolicies((list) => {
      const others = (list ?? []).filter((item) => item.id !== policy.id);
      return [...others, policy].sort((a, b) => a.id - b.id);
    });
    setEditing(null);
    setSaved(created ? `Creaste la política "${policy.name}".` : `Guardaste la versión ${policy.version} de "${policy.name}". Aplica a altas nuevas.`);
  }, []);
  const current = typeof editing === "number" ? policies?.find((item) => item.id === editing) : undefined;
  return (
    <div className="grid max-w-4xl gap-6">
      <header>
        <p className="eyebrow mb-2">Configuración</p>
        <h1 className="title mb-3">Políticas de cobro</h1>
        <p className="muted">
          Define cómo se cobra cada tipo de plan. Cada plan usa una política y varios planes pueden compartir la misma.
        </p>
      </header>
      <p className="notice">
        Configura las reglas dentro del plan. Una copia nueva solo se usa en planes nuevos y no modifica los planes vendidos.
      </p>
      {saved && editing === null && (
        <p role="status" className="notice">
          {saved}
        </p>
      )}
      {loadError ? (
        <div className="panel grid gap-4">
          <p role="alert">{loadError}</p>
          <button type="button" className="secondary w-fit" onClick={() => { setLoadError(null); setAttempt((value) => value + 1); }}>
            Reintentar
          </button>
        </div>
      ) : policies === null ? (
        <p className="muted" role="status">
          Consultando las políticas…
        </p>
      ) : editing !== null ? (
        <PolicyEditor
          key={String(editing)}
          gymId={gymId}
          policy={current}
          onCancel={() => setEditing(null)}
          onDone={done}
        />
      ) : (
        <PolicyList policies={policies} canEdit={canEdit} onCreate={() => { setSaved(null); setEditing("new"); }} onEdit={(id) => { setSaved(null); setEditing(id); }} />
      )}
    </div>
  );
}
function PolicyList({
  policies,
  canEdit,
  onCreate,
  onEdit,
}: {
  policies: BillingPolicy[];
  canEdit: boolean;
  onCreate: () => void;
  onEdit: (id: number) => void;
}) {
  const create = canEdit && (
    <button type="button" className="primary w-fit" onClick={onCreate}>
      <Plus size={16} aria-hidden />
      Crear política
    </button>
  );
  if (!policies.length)
    return (
      <section className="panel grid gap-4" aria-label="Sin políticas">
        <h2 className="text-2xl">Aún no tienes políticas de cobro</h2>
        <p className="muted">
          Puedes configurar estas reglas dentro de Crear plan, sin altas separadas.
        </p>
        {create}
      </section>
    );
  return (
    <section className="grid gap-4" aria-label="Políticas de cobro">
      {create}
      <ul className="grid gap-3">
        {policies.map((policy) => (
          <li key={policy.id} className="card grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-bold">{policy.name}</p>
                <span className="badge">{KIND_INFO[policy.kind].title}</span>
                <span className="caption">Versión {policy.version}</span>
              </div>
              <p className="caption mt-1">{summary(policy)}</p>
              <p className="caption mt-1">
                {policy.plans_count === 0 ? "Ningún plan la usa todavía" : `La usan ${policy.plans_count} ${policy.plans_count === 1 ? "plan" : "planes"}`}
              </p>
            </div>
            {canEdit && (
              <button type="button" className="secondary w-fit" onClick={() => onEdit(policy.id)}>
                <Pencil size={16} aria-hidden />
                Editar
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
// Llaves del contrato que no coinciden con las del formulario.
const SERVER_FIELD: Record<string, keyof PolicyForm | "reason"> = { kind: "kind" };
export function PolicyEditor({
  gymId,
  policy,
  onCancel,
  onDone,
  draft,
  onDraft,
  initialForm,
  onFormChange,
}: {
  gymId: number;
  policy?: BillingPolicy;
  draft?: BillingPolicyInput;
  initialForm?: PolicyForm;
  onFormChange?: (form: PolicyForm) => void;
  onDraft?: (input: BillingPolicyInput) => void;
  onCancel: () => void;
  onDone: (policy: BillingPolicy, created: boolean) => void;
}) {
  const api = useStaffApi();
  const [form, setForm] = useState<PolicyForm>(initialForm ?? (policy ? toForm(policy) : draft ? toForm({ ...draft, id: 0, version: 1, plans_count: 0, updated_at: "" }) : EMPTY_FORM));
  useEffect(() => { onFormChange?.(form); }, [form, onFormChange]);
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const clearError = (key: string) => {
    setError(null);
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([name]) => name !== key)));
  };
  const set = <K extends keyof PolicyForm>(key: K, value: PolicyForm[K]) => {
    setForm((data) => ({ ...data, [key]: value }));
    clearError(key);
  };
  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = validatePolicy(form);
    if (policy && !reason.trim()) found.reason = "Escribe el motivo del cambio.";
    setErrors(found);
    if (Object.keys(found).length) {
      setError("Revisa los campos marcados.");
      return;
    }
    if (onDraft) { onDraft(toInput(form)); return; }
    setSaving(true);
    setError(null);
    try {
      const path = policy ? `staff/gyms/${gymId}/billing-policies/${policy.id}/` : `staff/gyms/${gymId}/billing-policies/`;
      const { res, body } = await api<BillingPolicy & ApiError>(path, {
        method: policy ? "PUT" : "POST",
        body: JSON.stringify(policy ? { ...toInput(form), reason: reason.trim() } : toInput(form)),
      });
      if (res.ok && body) return onDone(body, !policy);
      const fields = (body?.detail as { fields?: Record<string, string> } | undefined)?.fields;
      if (fields) setErrors(Object.fromEntries(Object.entries(fields).map(([key, message]) => [SERVER_FIELD[key] ?? key, message])));
      setError(
        res.status === 404 || res.status === 405
          ? "Las políticas de cobro aún no están disponibles en el servidor."
          : (body?.message ?? "No pudimos guardar la política. Intenta de nuevo."),
      );
    } catch {
      setError("No pudimos guardar la política. Revisa tu conexión e intenta de nuevo.");
    }
    setSaving(false);
  }
  const number = (key: keyof PolicyForm, label: string, hint?: string, props: { min?: number; max?: number } = {}) => (
    <Field id={key} label={label} hint={hint} error={errors[key]}>
      <input
        id={key}
        className="input w-full"
        inputMode="numeric"
        type="number"
        min={props.min}
        max={props.max}
        value={form[key]}
        aria-invalid={Boolean(errors[key])}
        aria-describedby={`${key}-help ${key}-error`}
        onChange={(event) => set(key, event.target.value as PolicyForm[typeof key])}
      />
    </Field>
  );
  return (
    <form className="panel grid gap-8" onSubmit={submit} noValidate>
      <div>
        <h2 ref={heading} tabIndex={-1} className="text-2xl">
          {onDraft ? "Cómo se cobra este plan" : policy ? `Editar "${policy.name}"` : "Nueva política de cobro"}
        </h2>
        <p className="muted mt-2">
          {policy ? `Guardarás la versión ${policy.version + 1}. Los socios inscritos con la versión ${policy.version} no cambian.` : "Todos los campos son obligatorios."}
        </p>
      </div>
      {!onDraft && <><Field id="name" label="Nombre" hint='Para reconocerla al crear un plan. Ej. "Mensual con tarjeta".' error={errors.name}>
        <input id="name" className="input w-full" maxLength={120} value={form.name} aria-invalid={Boolean(errors.name)} onChange={(event) => set("name", event.target.value)} />
      </Field>
      <Choice
        legend="Tipo de cobro"
        name="kind"
        value={form.kind}
        error={errors.kind}
        disabled={Boolean(policy)}
        hint={policy ? "El tipo no se puede cambiar. Si necesitas otro, crea una política nueva." : undefined}
        options={(["recurring", "one_time"] as const).map((kind) => ({ value: kind, ...KIND_INFO[kind] }))}
        onChange={(value) => set("kind", value)}
      />
      </>}
      {form.kind === "recurring" && (
        <>
          <Section title="Cobro mensual" text="Cuándo se intenta cobrar la mensualidad a la tarjeta guardada.">
            <div className="grid gap-5 sm:grid-cols-2">
              {number("window_start_day", "Día de inicio", "Se genera el cargo y se hace el primer intento. Del 1 al 28.", { min: 1, max: 28 })}
              {number("window_end_day", "Día de fin", "Último día para cobrar ese cargo.", { min: 1, max: 28 })}
            </div>
            <Field id="retry_days" label="Días de intento" hint="Días de la ventana en que se intenta cobrar, separados por coma. Ej. 1, 3, 5." error={errors.retry_days}>
              <input id="retry_days" className="input w-full" value={form.retry_days} aria-invalid={Boolean(errors.retry_days)} onChange={(event) => set("retry_days", event.target.value)} />
            </Field>
          </Section>
          <Section title="Si el pago falla" text="Qué pasa con el acceso del socio y cuándo se suspende.">
            <div className="grid gap-5 sm:grid-cols-2">
              {number("grace_days", "Días de gracia", "Días que conserva el acceso después de la primera falla. 0 = sin días adicionales de acceso.", { min: 0, max: 10 })}
              {number("max_failures", "Fallas para suspender", "Al alcanzar el límite conserva el acceso hasta que termine la gracia.", { min: 1 })}
            </div>
            <Choice
              legend="¿Qué cuenta como una falla?"
              name="failure_mode"
              value={form.failure_mode}
              error={errors.failure_mode}
              options={(["same_charge", "distinct_months"] as const).map((value) => ({ value, ...FAILURE_MODE[value] }))}
              onChange={(value) => set("failure_mode", value)}
            />
            <Choice
              legend="Al suspender, ¿qué pasa con los cargos no pagados?"
              name="void_on_suspend"
              value={form.void_on_suspend}
              error={errors.void_on_suspend}
              options={[
                { value: "no", title: "Se siguen debiendo", text: "Para reconectarse, el socio paga lo pendiente." },
                { value: "yes", title: "Se anulan", text: "Se perdonan; para reconectarse solo paga la reconexión." },
              ]}
              onChange={(value) => set("void_on_suspend", value)}
            />
          </Section>
          <Section title="Reconexión" text="Hasta cuándo un socio suspendido puede volver pagando, sin inscribirse de nuevo.">
            <Choice legend="¿Permite reconexión?" name="reconnection_enabled" value={form.reconnection_enabled} error={errors.reconnection_enabled} options={[{value: "yes", title: "Sí", text: "Puede volver sin una inscripción nueva."}, {value: "no", title: "No", text: "Debe contratar otro plan."}]} onChange={value => set("reconnection_enabled", value)} />
            {form.reconnection_enabled === "yes" && <>
            {number("reconnection_price", "Precio de reconexión (MXN)", "Puede ser 0.", {min: 0})}
            <Choice
              legend="Plazo para reconectarse"
              name="reconnection_reference"
              value={form.reconnection_reference}
              error={errors.reconnection_reference}
              options={(["calendar_year", "from_enrollment", "from_suspension"] as const).map((value) => ({ value, ...RECONNECTION[value] }))}
              onChange={(value) => set("reconnection_reference", value)}
            />
            </>}
          </Section>
          <Section title="Baja" text="Cómo deja de cobrarse cuando el socio quiere irse.">
            {number("notice_days", "Días de aviso", "Si avisa con esta anticipación antes de la siguiente ventana, ya no se genera el siguiente cargo.", { min: 0 })}
            <Choice
              legend="¿Cómo se completa la baja?"
              name="finish_cancel_at_desk"
              value={form.finish_cancel_at_desk}
              error={errors.finish_cancel_at_desk}
              options={[
                { value: "yes", title: "En recepción", text: "Recepción revisa adeudos y penalización y la confirma." },
                { value: "no", title: "Automáticamente", text: "Se completa sola al cumplirse el aviso." },
              ]}
              onChange={(value) => set("finish_cancel_at_desk", value)}
            />
          </Section>
          <Section title="Plazo forzoso" text="Un tiempo mínimo de permanencia. Si cancela antes, paga una penalización.">
            <Choice
              legend="¿Tiene plazo forzoso?"
              name="has_term"
              value={form.has_term}
              error={errors.has_term}
              options={[
                { value: "no", title: "Sin plazo forzoso", text: "Puede darse de baja cuando quiera, con el aviso." },
                { value: "yes", title: "Con plazo forzoso", text: "Se compromete a un número de meses." },
              ]}
              onChange={(value) => set("has_term", value)}
            />
            {form.has_term === "yes" && (
              <>
                <div className="grid gap-5 sm:grid-cols-2">
                  {number("term_months", "Meses de plazo", undefined, { min: 1 })}
                  <Field id="penalty_type" label="Tipo de penalización" error={errors.penalty_type}>
                    <select id="penalty_type" className="input w-full" value={form.penalty_type} aria-invalid={Boolean(errors.penalty_type)} onChange={(event) => set("penalty_type", event.target.value as PolicyForm["penalty_type"])}>
                      <option value="">Elige una opción</option>
                      {(["percent_remaining", "fixed"] as const).map((value) => (
                        <option key={value} value={value}>
                          {PENALTY[value]}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                {form.penalty_type &&
                  number(
                    "penalty_value",
                    form.penalty_type === "fixed" ? "Monto de la penalización (MXN)" : "Porcentaje de lo que falta (%)",
                    form.penalty_type === "fixed" ? "IVA incluido." : "Se calcula sobre las mensualidades que faltan para cumplir el plazo.",
                    { min: 0, max: form.penalty_type === "fixed" ? undefined : 100 },
                  )}
                <Choice
                  legend="Al cumplir el plazo"
                  name="at_term_end"
                  value={form.at_term_end}
                  error={errors.at_term_end}
                  options={(["continue", "end"] as const).map((value) => ({ value, ...TERM_END[value] }))}
                  onChange={(value) => set("at_term_end", value)}
                />
              </>
            )}
          </Section>
        </>
      )}
      {form.kind === "one_time" && (
        <>
          <Section title="Vigencia" text="Cuánto tiempo da acceso el pago, contado desde que se paga.">
            <div className="grid gap-5 sm:grid-cols-2">
              {number("validity_value", "Duración", undefined, { min: 1 })}
              <Field id="validity_unit" label="Unidad" error={errors.validity_unit}>
                <select id="validity_unit" className="input w-full" value={form.validity_unit} onChange={(event) => set("validity_unit", event.target.value as PolicyForm["validity_unit"])}>
                  <option value="days">Días</option>
                  <option value="months">Meses</option>
                </select>
              </Field>
            </div>
          </Section>
          <Section title="Días extra" text="Que el socio pague días adicionales cuando se le termina la vigencia.">
            <Choice
              legend="¿Se pueden comprar días extra?"
              name="allow_extra_days"
              value={form.allow_extra_days}
              error={errors.allow_extra_days}
              options={[
                { value: "yes", title: "Sí", text: "Solo cuando la vigencia ya terminó. Corren desde el día del pago, sin máximo. El precio por día se define en cada plan. No agrega accesos ni invitados." },
                { value: "no", title: "No", text: "Al terminar la vigencia tiene que volver a pagar el plan." },
              ]}
              onChange={(value) => set("allow_extra_days", value)}
            />
          </Section>
        </>
      )}
      {policy && (
        <Field id="reason" label="Motivo del cambio" hint="Queda en la auditoría." error={errors.reason}>
          <textarea id="reason" className="input w-full" rows={3} value={reason} aria-invalid={Boolean(errors.reason)} onChange={(event) => { setReason(event.target.value); clearError("reason"); }} />
        </Field>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-between gap-3 border-t border-neutral-700 pt-5">
        <button type="button" className="secondary" onClick={onCancel} disabled={saving}>
          {onDraft ? "Anterior" : "Cancelar"}
        </button>
        <button className="primary" disabled={saving}>
          {saving ? "Guardando…" : onDraft ? "Continuar a revisión" : policy ? "Guardar nueva versión" : "Crear política"}
        </button>
      </div>
    </form>
  );
}
function Section({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section className="grid gap-5 border-t border-neutral-700 pt-6">
      <div>
        <h3 className="text-xl font-semibold">{title}</h3>
        <p className="caption mt-1">{text}</p>
      </div>
      {children}
    </section>
  );
}
function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div className="grid content-start gap-2">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      {children}
      {hint && <p id={`${id}-help`} className="caption">{hint}</p>}
      {error && <p id={`${id}-error`} className="error">{error}</p>}
    </div>
  );
}
function Choice<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
  error,
  hint,
  disabled = false,
}: {
  legend: string;
  name: string;
  value: T | "";
  options: { value: T; title: string; text: string }[];
  onChange: (value: T) => void;
  error?: string;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <fieldset className="grid gap-3" aria-invalid={Boolean(error)}>
      <legend className="label mb-2">{legend}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((option) => (
          <label key={option.value} className={`card flex items-start gap-3 ${disabled ? "opacity-70" : "cursor-pointer"}`}>
            <input type="radio" className="mt-1" name={name} value={option.value} checked={value === option.value} disabled={disabled} onChange={() => onChange(option.value)} />
            <span>
              <span className="block font-semibold">{option.title}</span>
              <span className="caption mt-1 block">{option.text}</span>
            </span>
          </label>
        ))}
      </div>
      {hint && <p className="caption">{hint}</p>}
      {error && <p className="error">{error}</p>}
    </fieldset>
  );
}
