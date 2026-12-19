"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { CalendarClock, Copy, LockKeyhole, Plus, TrendingUp } from "lucide-react";

import type { ApiError, BillingCalendar, Plan } from "@/lib/api/types";
import {
  allErrors,
  calendarError,
  describePlan,
  EMPTY_PLAN,
  explainCalendar,
  INFO,
  isLocked,
  money,
  parseDays,
  planForm,
  planInput,
  STEP_TITLE,
  statusLabel,
  stepErrors,
  stepsFor,
  type PlanForm,
} from "@/lib/plan-config";
import { useStaffApi } from "../../../staff-api";
import { Choice, Field, YES_NO } from "./form-parts";

// Planes y cobros de la sucursal (D-55, D-56; ADM-301 a ADM-304).
// Contratos: plans/, plans/{id}/offering/, plans/{id}/price-changes/ y billing-calendar/.

type View = { name: "list" } | { name: "wizard"; plan?: Plan; duplicate?: boolean } | { name: "price"; plan: Plan };

const fieldsOf = (body: ApiError | null) => (body?.detail as { fields?: Record<string, string> } | null | undefined)?.fields;

export default function Plans({ gymId, canEdit }: { gymId: number; canEdit: boolean }) {
  const api = useStaffApi();
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [calendar, setCalendar] = useState<BillingCalendar | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState<View>({ name: "list" });
  const [message, setMessage] = useState("");
  const [detail, setDetail] = useState<number | null>(null);
  const [retire, setRetire] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([api<Plan[] & ApiError>(`staff/gyms/${gymId}/plans/`), api<BillingCalendar & ApiError>(`staff/gyms/${gymId}/billing-calendar/`)])
      .then(([plansRes, calendarRes]) => {
        if (!active) return;
        if (!plansRes.res.ok || !Array.isArray(plansRes.body))
          return setError(plansRes.res.status === 404 ? "Los planes aún no están disponibles en el servidor." : (plansRes.body?.message ?? "No pudimos consultar los planes."));
        setPlans(plansRes.body);
        setCalendar(calendarRes.res.ok && calendarRes.body ? calendarRes.body : { attempt_days: [], updated_at: null });
        setError("");
      })
      .catch(() => active && setError("No pudimos consultar los planes. Revisa tu conexión."));
    return () => {
      active = false;
    };
  }, [api, gymId, attempt]);

  const upsert = (plan: Plan) => setPlans((list) => [...(list ?? []).filter((item) => item.id !== plan.id), plan].sort((a, b) => a.id - b.id));
  const done = (plan: Plan, text: string) => {
    upsert(plan);
    setView({ name: "list" });
    setMessage(text);
  };

  async function offering(plan: Plan, status: "on_sale" | "retired") {
    setBusy(true);
    setError("");
    try {
      const { res, body } = await api<Plan & ApiError>(`staff/gyms/${gymId}/plans/${plan.id}/offering/`, { method: "PATCH", body: JSON.stringify({ status }) });
      if (!res.ok || !body) throw new Error(body?.message ?? "No pudimos cambiar el estado del plan.");
      upsert(body);
      setRetire(null);
      setMessage(status === "on_sale" ? `"${body.name}" ya está en venta.` : `"${body.name}" ya no se ofrece. Sus socios conservan sus condiciones.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  async function cancelChange(plan: Plan) {
    if (!plan.scheduled_price_change) return;
    setBusy(true);
    try {
      const { res, body } = await api<Plan & ApiError>(`staff/gyms/${gymId}/plans/${plan.id}/price-changes/${plan.scheduled_price_change.id}/`, { method: "DELETE" });
      if (!res.ok || !body) throw new Error(body?.message ?? "No pudimos cancelar el cambio de precio.");
      upsert(body);
      setMessage(`Cancelaste el cambio de precio de "${body.name}".`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Intenta de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  const listView = view.name === "list";
  return (
    <div className="grid max-w-5xl gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Configuración</p>
          <h1 className="title mb-3">Planes y cobros</h1>
          <p className="muted">Lo que vendes, cuánto cuesta y qué pasa si un socio no paga, en un solo lugar.</p>
        </div>
        {canEdit && listView && plans && (
          <button className="primary" onClick={() => { setMessage(""); setView({ name: "wizard" }); }}>
            <Plus size={18} aria-hidden />
            Crear plan
          </button>
        )}
      </header>

      {!canEdit && <p className="notice">Solo consulta. Puedes revisar precios y condiciones; los cambios los realiza el propietario.</p>}
      {message && listView && <p role="status" className="notice">{message}</p>}
      {error && (
        <div role="alert" className="notice flex flex-wrap items-center gap-3">
          {error}
          <button className="quiet" onClick={() => { setError(""); setAttempt((n) => n + 1); }}>Reintentar</button>
        </div>
      )}
      {!plans && !error && <p role="status" className="muted">Consultando planes…</p>}

      {plans && calendar && listView && (
        <>
          <CalendarCard gymId={gymId} calendar={calendar} canEdit={canEdit} onSaved={(next) => { setCalendar(next); setMessage("Guardaste el calendario de cobro. Aplica desde el siguiente ciclo."); }} />
          {plans.length === 0 ? (
            <section className="panel grid gap-3">
              <h2 className="text-2xl">Tu primer plan empieza aquí</h2>
              <p className="muted">Elige cómo se paga, qué incluye y cuánto cuesta. Inscripción, mantenimiento e invitados solo si los incluyes.</p>
            </section>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {plans.map((plan) => (
                <li key={plan.id} className="panel grid content-start gap-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <h2 className="text-xl font-bold">{plan.name}</h2>
                    <span className="badge">
                      {canEdit && isLocked(plan) && plan.status === "on_sale" && <LockKeyhole size={14} aria-hidden />}
                      {statusLabel(plan)}
                    </span>
                  </div>
                  <p className="text-2xl font-bold">
                    {money(plan.price)} <span className="caption">{plan.billing.kind === "recurring" ? "al mes" : "pago único"}</span>
                  </p>
                  {plan.scheduled_price_change && (
                    <div className="notice grid gap-2">
                      <p className="flex items-center gap-2 font-semibold">
                        <CalendarClock size={16} aria-hidden />
                        Cambia a {money(plan.scheduled_price_change.new_price)} el {formatDate(plan.scheduled_price_change.effective_date)}
                      </p>
                      <p className="caption">
                        {plan.scheduled_price_change.apply_to_current
                          ? `Aplica a ventas nuevas y a ${plan.scheduled_price_change.affected_members} socios actuales desde su siguiente cargo.${plan.scheduled_price_change.members_keeping_price ? ` ${plan.scheduled_price_change.members_keeping_price} con plazo forzoso conservan su precio hasta cumplirlo.` : ""}`
                          : "Solo ventas nuevas. Los socios actuales conservan su precio."}
                      </p>
                      <p className="caption">
                        {plan.scheduled_price_change.contract_version
                          ? `Contrato versión ${plan.scheduled_price_change.contract_version} publicado para este cambio.`
                          : "Falta publicar el contrato de este cambio."}{" "}
                        {canEdit && !plan.scheduled_price_change.contract_version && <a className="link" href={`/admin/s/${gymId}/documentos`}>Preparar contrato</a>}
                      </p>
                      {canEdit && <button className="quiet w-fit" disabled={busy} onClick={() => void cancelChange(plan)}>Cancelar cambio de precio</button>}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button className="secondary" onClick={() => setDetail(detail === plan.id ? null : plan.id)} aria-expanded={detail === plan.id}>
                      {detail === plan.id ? "Ocultar condiciones" : "Ver condiciones"}
                    </button>
                    {canEdit && (
                      <>
                        {!isLocked(plan) && plan.status !== "retired" && <button className="secondary" onClick={() => { setMessage(""); setView({ name: "wizard", plan }); }}>Editar</button>}
                        {plan.status === "draft" && <button className="primary" disabled={busy} onClick={() => void offering(plan, "on_sale")}>Poner en venta</button>}
                        {plan.status === "on_sale" && !plan.scheduled_price_change && (
                          <button className="secondary" onClick={() => { setMessage(""); setView({ name: "price", plan }); }}>
                            <TrendingUp size={16} aria-hidden />
                            Programar cambio de precio
                          </button>
                        )}
                        <button className="quiet" onClick={() => { setMessage(""); setView({ name: "wizard", plan, duplicate: true }); }}>
                          <Copy size={16} aria-hidden />
                          Duplicar
                        </button>
                        {plan.status === "on_sale" && <button className="quiet" onClick={() => setRetire(plan)}>Dejar de ofrecer</button>}
                      </>
                    )}
                  </div>
                  {canEdit && isLocked(plan) && plan.status !== "retired" && (
                    <p className="caption">Ya tiene socios: sus condiciones no cambian. Para otras condiciones, duplícalo; para el precio, programa un cambio.</p>
                  )}
                  {detail === plan.id && <Summary rows={describePlan(plan, calendar)} />}
                  {retire?.id === plan.id && (
                    <div className="card grid gap-3" role="region" aria-label="Confirmar dejar de ofrecer">
                      <p className="font-semibold">¿Dejar de ofrecer {plan.name}?</p>
                      <p className="caption">No admitirá ventas nuevas. Sus {plan.enrolled_count} socios conservan sus condiciones.</p>
                      <div className="flex flex-wrap gap-2">
                        <button className="secondary" disabled={busy} onClick={() => setRetire(null)}>Conservar en venta</button>
                        <button className="primary" disabled={busy} onClick={() => void offering(plan, "retired")}>{busy ? "Guardando…" : "Sí, dejar de ofrecer"}</button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {view.name === "wizard" && calendar && (
        <PlanWizard
          key={`${view.plan?.id ?? "new"}:${view.duplicate ?? false}`}
          gymId={gymId}
          plan={view.plan}
          duplicate={view.duplicate}
          calendar={calendar}
          onCancel={() => setView({ name: "list" })}
          onDone={(plan, published) => done(plan, published ? `"${plan.name}" quedó guardado y en venta.` : `Guardaste "${plan.name}" como borrador. Ponlo en venta cuando esté listo.`)}
        />
      )}
      {view.name === "price" && (
        <PriceChange gymId={gymId} plan={view.plan} onCancel={() => setView({ name: "list" })} onDone={(plan) => done(plan, `Programaste el cambio de precio de "${plan.name}".`)} />
      )}
    </div>
  );
}

const formatDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });

function Summary({ rows }: { rows: { label: string; text: string }[] }) {
  return (
    <dl className="grid gap-3">
      {rows.map((row) => (
        <div key={row.label} className="grid gap-1 sm:grid-cols-[10rem_minmax(0,1fr)]">
          <dt className="label">{row.label}</dt>
          <dd>{row.text}</dd>
        </div>
      ))}
    </dl>
  );
}

// Calendario de cobro de la sucursal: uno solo para todas las mensualidades (D-56).
function CalendarCard({ gymId, calendar, canEdit, onSaved }: { gymId: number; calendar: BillingCalendar; canEdit: boolean; onSaved: (calendar: BillingCalendar) => void }) {
  const api = useStaffApi();
  const configured = calendar.attempt_days.length > 0;
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(calendar.attempt_days.join(", "));
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const days = calendarError(text) ? [] : parseDays(text);

  async function save(event: FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    const wrong = calendarError(text);
    if (wrong) found.attempt_days = wrong;
    if (configured && !reason.trim()) found.reason = "Escribe el motivo del cambio.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      const { res, body } = await api<BillingCalendar & ApiError>(`staff/gyms/${gymId}/billing-calendar/`, {
        method: "PUT",
        body: JSON.stringify({ attempt_days: days, ...(configured ? { reason: reason.trim() } : {}) }),
      });
      if (!res.ok || !body) {
        setErrors({ ...(fieldsOf(body) ?? {}), form: body?.message ?? "No pudimos guardar el calendario." });
        return;
      }
      setEditing(false);
      setReason("");
      onSaved(body);
    } catch {
      setErrors({ form: "No pudimos guardar el calendario. Revisa tu conexión." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="panel grid gap-4" aria-labelledby="calendar-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="calendar-title" className="text-xl font-bold">Calendario de cobro de mensualidades</h2>
          <p className="caption mt-1">Uno para toda la sucursal. Los planes de pago único no lo usan.</p>
        </div>
        {canEdit && !editing && (
          <button className={configured ? "secondary" : "primary"} onClick={() => setEditing(true)}>
            {configured ? "Cambiar" : "Definir calendario"}
          </button>
        )}
      </div>
      {!editing &&
        (configured ? (
          <p>{explainCalendar(calendar.attempt_days)}</p>
        ) : (
          <p className="notice">Aún no defines cuándo se cobran las mensualidades. Lo necesitas antes de crear un plan de mensualidad.</p>
        ))}
      {editing && (
        <form className="grid gap-4" onSubmit={save} noValidate>
          <Field id="attempt_days" label="Días de intento de cobro" info={INFO.attempt_days} hint="Del 1 al 28, separados por coma. Ej. 1, 10, 28." error={errors.attempt_days}>
            <input id="attempt_days" className="input w-full" value={text} inputMode="numeric" aria-invalid={Boolean(errors.attempt_days)} onChange={(e) => { setText(e.target.value); setErrors({}); }} />
          </Field>
          {days.length > 0 && <p className="notice">{explainCalendar(days)}</p>}
          {configured && (
            <Field id="calendar-reason" label="Motivo del cambio" hint="Aplica desde el siguiente ciclo y queda en la auditoría." error={errors.reason}>
              <input id="calendar-reason" className="input w-full" value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
          )}
          {errors.form && <p role="alert" className="error">{errors.form}</p>}
          <div className="flex flex-wrap gap-2">
            <button className="primary" disabled={saving}>{saving ? "Guardando…" : "Guardar calendario"}</button>
            <button type="button" className="secondary" disabled={saving} onClick={() => { setEditing(false); setText(calendar.attempt_days.join(", ")); setErrors({}); }}>Cancelar</button>
          </div>
        </form>
      )}
    </section>
  );
}

function PlanWizard({
  gymId,
  plan,
  duplicate,
  calendar,
  onCancel,
  onDone,
}: {
  gymId: number;
  plan?: Plan;
  duplicate?: boolean;
  calendar: BillingCalendar;
  onCancel: () => void;
  onDone: (plan: Plan, published: boolean) => void;
}) {
  const api = useStaffApi();
  const [form, setForm] = useState<PlanForm>(plan ? { ...planForm(plan), ...(duplicate ? { name: "" } : {}) } : EMPTY_PLAN);
  const [index, setIndex] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const steps = stepsFor(form.kind);
  const step = steps[Math.min(index, steps.length - 1)];
  const editing = Boolean(plan && !duplicate);
  const recurring = form.kind === "recurring";

  useEffect(() => heading.current?.focus(), [index]);

  const set = <K extends keyof PlanForm>(key: K, value: PlanForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([name]) => name !== key)));
    setError("");
  };

  const text = (key: keyof PlanForm, label: string, props: { hint?: string; optional?: boolean; prefix?: string; numeric?: boolean } = {}) => (
    <Field id={`plan-${key}`} label={label} info={INFO[key]} hint={props.hint} error={errors[key]} optional={props.optional}>
      <div className="flex items-center gap-2">
        {props.prefix && <span className="muted" aria-hidden>{props.prefix}</span>}
        <input
          id={`plan-${key}`}
          className="input w-full"
          inputMode={props.numeric ? "decimal" : undefined}
          maxLength={props.numeric ? 12 : 100}
          value={form[key]}
          aria-invalid={Boolean(errors[key])}
          aria-describedby={errors[key] ? `plan-${key}-error` : undefined}
          onChange={(e) => set(key, e.target.value as PlanForm[typeof key])}
        />
      </div>
    </Field>
  );
  const yesNo = (key: keyof PlanForm, legend: string) => (
    <Choice legend={legend} name={`plan-${key}`} value={form[key] as "yes" | "no" | ""} options={YES_NO} error={errors[key]} info={INFO[key]} onChange={(value) => set(key, value as PlanForm[typeof key])} />
  );

  function next(event: FormEvent) {
    event.preventDefault();
    if (step === "review") return;
    const found = stepErrors(form, step, calendar);
    setErrors(found);
    if (Object.keys(found).length) return setError("Revisa los campos marcados.");
    setIndex(index + 1);
  }

  async function save(publish: boolean) {
    const found = allErrors(form, calendar);
    if (Object.keys(found).length) {
      setErrors(found);
      return setError("Hay campos por revisar en pasos anteriores.");
    }
    setBusy(true);
    setError("");
    try {
      const { res, body } = await api<Plan & ApiError>(`staff/gyms/${gymId}/plans/${editing ? `${plan!.id}/` : ""}`, { method: editing ? "PUT" : "POST", body: JSON.stringify(planInput(form)) });
      if (!res.ok || !body) {
        if (fieldsOf(body)) setErrors(fieldsOf(body)!);
        throw new Error(res.status === 409 ? "Este plan ya tiene socios y no se puede editar. Conservamos tu captura: cancela y duplícalo." : (body?.message ?? "No pudimos guardar el plan."));
      }
      let saved = body;
      if (publish && saved.status === "draft") {
        const offered = await api<Plan & ApiError>(`staff/gyms/${gymId}/plans/${saved.id}/offering/`, { method: "PATCH", body: JSON.stringify({ status: "on_sale" }) });
        if (offered.res.ok && offered.body) saved = offered.body;
      }
      onDone(saved, saved.status === "on_sale");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos guardar el plan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel grid gap-6" aria-labelledby="wizard-title">
      <div>
        <p className="eyebrow mb-2">{duplicate ? `Copia de ${plan?.name}` : editing ? "Editar plan sin socios" : "Nuevo plan"}</p>
        <h2 id="wizard-title" ref={heading} tabIndex={-1} className="text-2xl">
          {STEP_TITLE[step]}
        </h2>
        <ol className="mt-4 flex flex-wrap gap-2" aria-label="Pasos">
          {steps.map((id, i) => (
            <li key={id} className="badge" aria-current={i === index ? "step" : undefined} style={i === index ? { fontWeight: 700 } : { opacity: i < index ? 1 : 0.6 }}>
              {i + 1}. {STEP_TITLE[id].replace(/[¿?]/g, "")}
            </li>
          ))}
        </ol>
      </div>

      <form className="grid gap-6" onSubmit={next} noValidate>
        {step === "type" && (
          <>
            {text("name", "Nombre del plan")}
            <Choice
              legend="¿Cómo se paga?"
              name="plan-kind"
              value={form.kind}
              info={INFO.kind}
              error={errors.kind}
              options={[
                { value: "recurring", title: "Mensualidad", text: "Se cobra cada mes a la tarjeta, hasta que se da de baja." },
                { value: "one_time", title: "Pago único", text: "Paga una vez por un tiempo: 10 días, 3 meses, 1 año…" },
              ]}
              onChange={(value) => { set("kind", value); setIndex(0); }}
            />
            {form.kind === "one_time" && (
              <div className="grid gap-5 sm:grid-cols-2">
                {text("validity_value", "Duración", { numeric: true })}
                <Field id="plan-validity_unit" label="Unidad" error={errors.validity_unit}>
                  <select id="plan-validity_unit" className="input w-full" value={form.validity_unit} onChange={(e) => set("validity_unit", e.target.value as PlanForm["validity_unit"])}>
                    <option value="">Elige una opción</option>
                    <option value="days">Días</option>
                    <option value="months">Meses</option>
                  </select>
                </Field>
              </div>
            )}
            {recurring && (
              <>
                {yesNo("has_term", "¿Tiene plazo forzoso?")}
                {form.has_term === "yes" && (
                  <div className="grid gap-5">
                    <div className="grid gap-5 sm:grid-cols-2">
                      {text("term_months", "Meses de plazo", { numeric: true })}
                      <Field id="plan-penalty_type" label="Penalización por cancelar antes" error={errors.penalty_type}>
                        <select id="plan-penalty_type" className="input w-full" value={form.penalty_type} onChange={(e) => set("penalty_type", e.target.value as PlanForm["penalty_type"])}>
                          <option value="">Elige una opción</option>
                          <option value="percent_remaining">Porcentaje de lo que falta</option>
                          <option value="fixed">Monto fijo</option>
                        </select>
                      </Field>
                    </div>
                    {form.penalty_type && text("penalty_value", form.penalty_type === "fixed" ? "Monto de la penalización" : "Porcentaje (%)", { numeric: true, prefix: form.penalty_type === "fixed" ? "$" : undefined })}
                    <Choice
                      legend="Al cumplir el plazo"
                      name="plan-at_term_end"
                      value={form.at_term_end}
                      info={INFO.at_term_end}
                      error={errors.at_term_end}
                      options={[
                        { value: "continue", title: "Sigue mes a mes", text: "Ya sin plazo forzoso." },
                        { value: "end", title: "Termina", text: "Para seguir, contrata de nuevo." },
                      ]}
                      onChange={(value) => set("at_term_end", value)}
                    />
                  </div>
                )}
              </>
            )}
          </>
        )}

        {step === "includes" && (
          <>
            <Choice
              legend="Visitas del socio"
              name="plan-visits"
              value={form.visits}
              info={INFO.visits}
              error={errors.visits}
              options={[
                { value: "unlimited", title: "Ilimitadas" },
                { value: "limited", title: "Limitadas", text: recurring ? "Un número de visitas cada mes." : "Un número de visitas para toda la vigencia." },
              ]}
              onChange={(value) => set("visits", value)}
            />
            {form.visits === "limited" && text("access_limit", recurring ? "Visitas al mes" : "Visitas durante la vigencia", { numeric: true })}
            {yesNo("guests", "¿Incluye pases de invitado?")}
            {form.guests === "yes" && text("guest_quantity", recurring ? "Pases de invitado al mes" : "Pases de invitado durante la vigencia", { numeric: true })}
            {text("max_members", "Cupo máximo de socios", { optional: true, numeric: true, hint: "Vacío = sin límite." })}
          </>
        )}

        {step === "price" && (
          <>
            {text("price", recurring ? "Mensualidad" : "Precio del periodo", { numeric: true, prefix: "$", hint: "$0 es válido." })}
            <Group>
              {yesNo("enrollment", "¿Cobra inscripción?")}
              {form.enrollment === "yes" && text("enrollment_price", "Inscripción", { numeric: true, prefix: "$", hint: "Si es gratis, escribe 0." })}
            </Group>
            <Group>
              {yesNo("maintenance", "¿Cobra mantenimiento?")}
              {form.maintenance === "yes" && (
                <div className="grid gap-5 sm:grid-cols-3">
                  {text("maintenance_price", "Mantenimiento", { numeric: true, prefix: "$", hint: "Si es gratis, escribe 0." })}
                  {text("maintenance_interval", "Se cobra cada (meses)", { numeric: true })}
                  {text("maintenance_offset", recurring ? "Primero, meses después del primer corte" : "Primero, meses después del alta", { numeric: true })}
                </div>
              )}
            </Group>
            {recurring ? (
              <Group>
                {yesNo("reconnection", "¿Permite reconexión?")}
                {form.reconnection === "yes" && (
                  <>
                    {text("reconnection_price", "Precio de reconexión", { numeric: true, prefix: "$", hint: "Si es gratis, escribe 0." })}
                    <Choice
                      legend="¿Hasta cuándo puede reconectarse?"
                      name="plan-reconnection_reference"
                      value={form.reconnection_reference}
                      info={INFO.reconnection_reference}
                      error={errors.reconnection_reference}
                      options={[
                        { value: "calendar_year", title: "Hasta fin de año", text: "31 de diciembre del año de la suspensión." },
                        { value: "from_suspension", title: "12 meses desde la suspensión" },
                        { value: "from_enrollment", title: "12 meses desde su inscripción" },
                      ]}
                      onChange={(value) => set("reconnection_reference", value)}
                    />
                  </>
                )}
              </Group>
            ) : (
              <Group>
                {yesNo("extra_days", "¿Permite comprar días extra al vencer?")}
                {form.extra_days === "yes" && text("extra_day_price", "Precio por día extra", { numeric: true, prefix: "$" })}
              </Group>
            )}
          </>
        )}

        {step === "rules" && (
          <>
            <p className="notice">{explainCalendar(calendar.attempt_days)}</p>
            {text("grace_days", "Días de gracia después del último intento", { numeric: true, hint: "De 0 a 10." })}
            <Choice
              legend="Al suspenderse, lo que no pagó…"
              name="plan-void_on_suspend"
              value={form.void_on_suspend}
              info={INFO.void_on_suspend}
              error={errors.void_on_suspend}
              options={[
                { value: "no", title: "Se le sigue debiendo", text: "Lo paga para reconectarse." },
                { value: "yes", title: "Se le perdona", text: "Se anula al suspender." },
              ]}
              onChange={(value) => set("void_on_suspend", value)}
            />
            {text("notice_days", "Días de aviso para darse de baja", { numeric: true })}
            <Choice
              legend="¿Cómo se completa la baja?"
              name="plan-finish_cancel_at_desk"
              value={form.finish_cancel_at_desk}
              info={INFO.finish_cancel_at_desk}
              error={errors.finish_cancel_at_desk}
              options={[
                { value: "yes", title: "En recepción" },
                { value: "no", title: "Automática" },
              ]}
              onChange={(value) => set("finish_cancel_at_desk", value)}
            />
          </>
        )}

        {step === "review" && (
          <>
            <p className="muted">Así verá el socio las condiciones de «{form.name}». Revísalas: cuando alguien se inscriba ya no podrás cambiarlas, solo el precio.</p>
            <Summary rows={describePlan(planInput(form), calendar)} />
          </>
        )}

        {error && <p role="alert" className="error">{error}</p>}
        <div className="flex flex-wrap justify-between gap-3 border-t border-neutral-700 pt-5">
          <button type="button" className="quiet" disabled={busy} onClick={onCancel}>Cancelar</button>
          <div className="flex flex-wrap gap-2">
            {index > 0 && <button type="button" className="secondary" disabled={busy} onClick={() => { setIndex(index - 1); setError(""); }}>Anterior</button>}
            {step === "review" ? (
              <>
                {(!plan || duplicate || plan.status === "draft") && <button type="button" className="secondary" disabled={busy} onClick={() => void save(false)}>Guardar como borrador</button>}
                <button type="button" className="primary" disabled={busy} onClick={() => void save(true)}>
                  {busy ? "Guardando…" : editing && plan?.status !== "draft" ? "Guardar cambios" : "Guardar y poner en venta"}
                </button>
              </>
            ) : (
              <button className="primary" disabled={busy}>Continuar</button>
            )}
          </div>
        </div>
      </form>
    </section>
  );
}

function Group({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 border-t border-neutral-700 pt-5">{children}</div>;
}

function PriceChange({ gymId, plan, onCancel, onDone }: { gymId: number; plan: Plan; onCancel: () => void; onDone: (plan: Plan) => void }) {
  const api = useStaffApi();
  const recurring = plan.billing.kind === "recurring";
  const [price, setPrice] = useState("");
  const [date, setDate] = useState("");
  const [scope, setScope] = useState<"new" | "current" | "">(recurring ? "" : "new");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (!/^\d+(\.\d{1,2})?$/.test(price.trim())) found.new_price = "Escribe el precio nuevo.";
    if (!date) found.effective_date = "Elige la fecha.";
    if (!scope) found.scope = "Elige a quién aplica.";
    if (!reason.trim()) found.reason = "Escribe el motivo.";
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const { res, body } = await api<Plan & ApiError>(`staff/gyms/${gymId}/plans/${plan.id}/price-changes/`, {
        method: "POST",
        body: JSON.stringify({ new_price: Math.round(Number(price) * 100), effective_date: date, apply_to_current: scope === "current", reason: reason.trim() }),
      });
      if (!res.ok || !body) return setErrors({ ...(fieldsOf(body) ?? {}), form: body?.message ?? "No pudimos programar el cambio." });
      onDone(body);
    } catch {
      setErrors({ form: "No pudimos programar el cambio. Revisa tu conexión." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel grid gap-6" aria-labelledby="price-title">
      <div>
        <p className="eyebrow mb-2">{plan.name}</p>
        <h2 id="price-title" className="text-2xl">Programar cambio de precio</h2>
        <p className="muted mt-2">
          Precio actual: {money(plan.price)} {recurring ? "al mes" : "en un solo pago"}. Solo cambia el precio; las demás condiciones siguen igual.
        </p>
      </div>
      <form className="grid gap-5" onSubmit={submit} noValidate>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="new_price" label="Precio nuevo" error={errors.new_price}>
            <div className="flex items-center gap-2">
              <span className="muted" aria-hidden>$</span>
              <input id="new_price" className="input w-full" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
          </Field>
          <Field id="effective_date" label="A partir de" hint="Debe dar tiempo de avisar a tus socios." error={errors.effective_date}>
            <input id="effective_date" type="date" className="input w-full" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        {recurring ? (
          <Choice
            legend="¿A quién aplica?"
            name="price-scope"
            value={scope}
            error={errors.scope}
            options={[
              { value: "new", title: "Solo ventas nuevas", text: "Los socios actuales conservan su precio." },
              { value: "current", title: "También a socios actuales", text: "Desde su siguiente cargo después de la fecha. Quien tenga plazo forzoso conserva su precio hasta cumplirlo." },
            ]}
            onChange={setScope}
          />
        ) : (
          <p className="notice">En pago único el precio nuevo aplica solo a ventas nuevas: los socios actuales ya pagaron.</p>
        )}
        <Field id="price-reason" label="Motivo" hint="Queda en la auditoría." error={errors.reason}>
          <input id="price-reason" className="input w-full" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        {errors.form && <p role="alert" className="error">{errors.form}</p>}
        <div className="flex flex-wrap justify-between gap-3 border-t border-neutral-700 pt-5">
          <button type="button" className="quiet" disabled={busy} onClick={onCancel}>Cancelar</button>
          <button className="primary" disabled={busy}>{busy ? "Programando…" : "Programar cambio"}</button>
        </div>
      </form>
    </section>
  );
}
