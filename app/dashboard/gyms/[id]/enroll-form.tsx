"use client";

import { type FormEvent, useState } from "react";

import { type Gym, mxn, useApi } from "../../use-api";

type Errors = Record<string, string>;

const FIELD =
  "min-h-12 w-full min-w-0 rounded-lg border border-[#CECECE] bg-[#212121] p-[10px] text-base text-[#CECECE] placeholder:text-[#A3A3A3]";

export default function EnrollForm({
  gym,
  onDone,
}: {
  gym: Gym;
  onDone: () => Promise<void>;
}) {
  const api = useApi();
  const [planId, setPlanId] = useState<number | null>(
    gym.plans.length === 1 ? gym.plans[0].id : null,
  );
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const plan = gym.plans.find((p) => p.id === planId);
  const today = plan ? Number(gym.enrollment_fee) + Number(plan.monthly_price) : null;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const next: Errors = {};
    if (!planId) next.plan_id = "Elige un plan.";
    if (!String(form.get("first_name")).trim()) next.first_name = "Escribe tu nombre.";
    if (!String(form.get("last_name")).trim()) next.last_name = "Escribe tus apellidos.";
    if (!/^\d{10}$/.test(String(form.get("phone")).trim()))
      next.phone = "El celular debe tener 10 dígitos.";
    if (!form.get("accepted")) next.accepted = "Debes aceptar los términos.";
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const { res, body } = await api(`/api/gyms/${gym.id}/enroll/`, {
        method: "POST",
        body: JSON.stringify({
          plan_id: planId,
          first_name: form.get("first_name"),
          last_name: form.get("last_name"),
          phone: form.get("phone"),
          accepted: true,
        }),
      });
      if (res.status === 201 || res.status === 409) return await onDone();
      if (res.status === 400 && body) setErrors(body);
      else setFormError("No pudimos crear tu membresía. Intenta de nuevo.");
    } catch {
      setFormError("No pudimos crear tu membresía. Intenta de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-[9px]">
      <fieldset className="grid gap-[9px]">
        <legend className="mb-2 font-display text-[1.75rem] font-medium">Elige tu plan</legend>
        {gym.plans.map((p) => (
          <label
            key={p.id}
            className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border p-4 ${
              planId === p.id ? "border-white bg-[#212121]" : "border-[#3A3A3A]"
            }`}
          >
            <span className="flex items-center gap-3">
              <input
                type="radio"
                name="plan"
                checked={planId === p.id}
                onChange={() => setPlanId(p.id)}
                className="size-5 accent-white"
              />
              <span className="font-bold">{p.name}</span>
            </span>
            <span>{mxn(p.monthly_price)} / mes</span>
          </label>
        ))}
        {errors.plan_id && <p className="text-sm text-[#FF8A80]">{errors.plan_id}</p>}
      </fieldset>

      <h2 className="mt-4 font-display text-[1.75rem] font-medium">Tus datos</h2>
      {(
        [
          ["first_name", "Nombre(s)", "Tu nombre", "given-name", "text"],
          ["last_name", "Apellidos", "Tus apellidos", "family-name", "text"],
          ["phone", "Celular", "10 dígitos", "tel-national", "tel"],
        ] as const
      ).map(([name, label, placeholder, autoComplete, type]) => (
        <div key={name} className="grid gap-[9px]">
          <label htmlFor={name} className="text-[0.86rem] font-bold">
            {label}
          </label>
          <input
            id={name}
            name={name}
            type={type}
            inputMode={type === "tel" ? "numeric" : undefined}
            autoComplete={autoComplete}
            placeholder={placeholder}
            aria-invalid={Boolean(errors[name])}
            className={FIELD}
          />
          {errors[name] && <p className="text-sm text-[#FF8A80]">{errors[name]}</p>}
        </div>
      ))}

      <div className="mt-4 rounded-2xl bg-[#212121] p-[25px]">
        <h2 className="mb-3 font-display text-[1.75rem] font-medium">Resumen</h2>
        <dl className="grid grid-cols-[1fr_auto] gap-y-2 text-[#CECECE]">
          <dt>Inscripción</dt>
          <dd>{mxn(gym.enrollment_fee)}</dd>
          <dt>Primer mes{plan ? ` · ${plan.name}` : ""}</dt>
          <dd>{plan ? mxn(plan.monthly_price) : "—"}</dd>
          <dt className="font-bold text-white">Total hoy</dt>
          <dd className="font-bold text-white">{today === null ? "—" : mxn(today)}</dd>
        </dl>
        <p className="mt-3 text-[0.82rem] text-[#A3A3A3]">
          Mantenimiento anual de {mxn(gym.maintenance_fee)}. Pago simulado: aún no hay cobro con tarjeta.
        </p>
      </div>

      <label className="mt-2 flex items-start gap-3 text-[0.9rem]">
        <input type="checkbox" name="accepted" className="mt-1 size-5 accent-white" />
        <span>Acepto los términos y condiciones y el aviso de privacidad.</span>
      </label>
      {errors.accepted && <p className="text-sm text-[#FF8A80]">{errors.accepted}</p>}
      {formError && (
        <p role="alert" className="text-sm text-[#FF8A80]">
          {formError}
        </p>
      )}

      <button
        type="submit"
        disabled={saving}
        className="mt-2 min-h-12 w-full rounded-lg border border-white bg-white px-[14px] py-[11px] font-bold text-black disabled:opacity-50 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-white"
      >
        {saving ? "Creando…" : "Crear mi membresía"}
      </button>
    </form>
  );
}
