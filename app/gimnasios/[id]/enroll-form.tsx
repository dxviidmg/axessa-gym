"use client";

import { type FormEvent, useEffect, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { Check } from "lucide-react";

import { type Gym, mxn, useApi } from "../use-api";

type Errors = Record<string, string>;

export default function EnrollForm({
  gym,
  onDone,
}: {
  gym: Gym;
  onDone: () => Promise<void>;
}) {
  const api = useApi();
  const { user: clerkUser } = useUser();
  const [profile, setProfile] = useState<Record<string, string> | null>(null);
  const [planId, setPlanId] = useState<number | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Precarga con lo que ya sabemos de la persona (backend /api/me/, o Clerk si falta).
  useEffect(() => {
    (async () => {
      const { res, body } = await api("/api/me/");
      setProfile(res.ok && body ? body : {});
    })();
  }, [api]);

  const defaults: Record<string, string> = {
    first_name: profile?.first_name || clerkUser?.firstName || "",
    last_name: profile?.last_name || clerkUser?.lastName || "",
    phone:
      profile?.phone ||
      (clerkUser?.primaryPhoneNumber?.phoneNumber ?? "").replace(/\D/g, "").slice(-10),
  };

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
      // Stripe guarda la tarjeta y cobra; la membresia se crea al volver, no antes.
      if (res.ok && body?.url) {
        window.location.href = body.url;
        return;
      }
      if (res.status === 409) {
        setFormError(body?.detail ?? "No pudimos continuar.");
        return await onDone();
      }
      if (res.status === 400 && body) setErrors(body);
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
        <p className="mb-2 text-xs font-bold uppercase tracking-widest text-neutral-400">
          Inscripción · Paso 1 de 2
        </p>
        <h2 className="mb-4 font-display text-4xl font-semibold">Encuentra tu plan</h2>
        <div className="grid gap-4">
          {gym.plans.map((option) => (
            <article
              key={option.id}
              className="flex flex-col rounded-xl border border-neutral-700 p-4"
            >
              <h3 className="font-display text-2xl">{option.name}</h3>
              <p className="my-3 text-xl font-bold">
                {mxn(option.monthly_price)}{" "}
                <span className="text-sm font-normal leading-relaxed text-neutral-300">
                  MXN al mes
                </span>
              </p>
              <p className="text-sm leading-relaxed text-neutral-300">
                Inscripción: {mxn(gym.enrollment_fee)}
                <br />
                Mantenimiento anual: {mxn(gym.maintenance_fee)}
              </p>
              <ul className="my-4 grow space-y-2">
                {option.benefits.map((benefit) => (
                  <li
                    key={benefit}
                    className="flex items-start gap-2 text-sm leading-relaxed text-neutral-300"
                  >
                    <Check size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                    {benefit}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => setPlanId(option.id)}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-bold text-black hover:bg-neutral-200"
              >
                Seleccionar {option.name}
              </button>
            </article>
          ))}
        </div>
      </section>
    );

  return (
    <form onSubmit={submit} noValidate className="grid gap-[9px]">
      <p className="mb-0 text-xs font-bold uppercase tracking-widest text-neutral-400">
        Inscripción · Paso 2 de 2
      </p>
      <div className="flex items-center justify-between gap-3 rounded-lg border border-neutral-700 p-4">
        <span>
          <span className="block font-display text-2xl">{plan.name}</span>
          <span className="text-sm text-neutral-300">{mxn(plan.monthly_price)} MXN al mes</span>
        </span>
        <button
          type="button"
          onClick={() => setPlanId(null)}
          className="min-h-11 px-2 text-sm font-bold underline"
        >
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
            key={`${name}-${profile ? "loaded" : "loading"}`}
            id={name}
            name={name}
            defaultValue={defaults[name]}
            type={type}
            inputMode={type === "tel" ? "numeric" : undefined}
            autoComplete={autoComplete}
            placeholder={placeholder}
            aria-invalid={Boolean(errors[name])}
            className="input"
          />
          {errors[name] && <p className="error">{errors[name]}</p>}
        </div>
      ))}

      <div className="mt-4 card">
        <h2 className="mb-3 font-display text-[1.75rem] font-medium">Resumen</h2>
        <dl className="grid grid-cols-[1fr_auto] gap-y-2 text-neutral-300">
          <dt>Inscripción</dt>
          <dd>{mxn(gym.enrollment_fee)}</dd>
          <dt>Primer mes{plan ? ` · ${plan.name}` : ""}</dt>
          <dd>{plan ? mxn(plan.monthly_price) : "—"}</dd>
          <dt className="font-bold text-white">Total hoy</dt>
          <dd className="font-bold text-white">{today === null ? "—" : mxn(today)}</dd>
        </dl>
        <p className="mt-3 text-[0.82rem] text-neutral-400">
          Mantenimiento anual de {mxn(gym.maintenance_fee)}. Al continuar te llevamos a Stripe para guardar tu tarjeta. Tu membresía se crea cuando se completa el cobro de hoy.
        </p>
      </div>

      <label className="mt-2 flex items-start gap-3 text-[0.9rem]">
        <input type="checkbox" name="accepted" className="mt-1 size-5 accent-white" />
        <span>Acepto los términos y condiciones y el aviso de privacidad.</span>
      </label>
      {errors.accepted && <p className="error">{errors.accepted}</p>}
      {formError && (
        <p role="alert" className="error">
          {formError}
        </p>
      )}

      <button
        type="submit"
        disabled={saving}
        className="primary mt-2 w-full"
      >
        {saving ? "Creando…" : "Continuar a pago"}
      </button>
    </form>
  );
}
