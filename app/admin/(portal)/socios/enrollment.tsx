"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useState } from "react";
import { Check, Mail, ScanFace } from "lucide-react";

import type { ApiError, DeskEnrollment, Plan } from "@/lib/api/types";
import { branchHref } from "@/lib/navigation";
import { useStaffApi } from "../../staff-api";

// Alta en mostrador (ADM-101, POST staff/gyms/{id}/members/). Recepción captura los datos y el plan
// que eligió el cliente, después su identificación con el flujo de validación de siempre. Al cliente
// le llega un correo para crear su cuenta con ese correo, aceptar privacidad y contrato (lo hace él,
// no el personal) y registrar su tarjeta: al pagar queda inscrito.

type Fields = { email: string; first_name: string; last_name: string; phone: string; plan_id: string };
const EMPTY: Fields = { email: "", first_name: "", last_name: "", phone: "", plan_id: "" };
const STAGES = ["Datos y plan", "Identificación", "Correo al socio"];
const mxn = (cents: number) => (cents / 100).toLocaleString("es-MX", { style: "currency", currency: "MXN" });

export default function AssistedEnrollment({ gymId }: { gymId: string }) {
  const api = useStaffApi();
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<{ text: string; memberId?: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<DeskEnrollment | null>(null);
  const [resent, setResent] = useState("");
  const directory = /^\d+$/.test(gymId) ? branchHref(gymId, "socios") : "/admin";

  useEffect(() => {
    let active = true;
    api<Plan[]>(`staff/gyms/${gymId}/plans/`)
      .then(({ res, body }) => active && setPlans(res.ok && Array.isArray(body) ? body.filter((p) => p.status === "on_sale") : []))
      .catch(() => active && setPlans([]));
    return () => {
      active = false;
    };
  }, [api, gymId]);

  const set = (key: keyof Fields, value: string) => {
    setFields((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const local: Record<string, string> = {};
    if (!fields.email.trim()) local.email = "Escribe el correo del cliente.";
    if (!fields.first_name.trim()) local.first_name = "Escribe su nombre.";
    if (!fields.last_name.trim()) local.last_name = "Escribe sus apellidos.";
    if (fields.phone && !/^\d{10}$/.test(fields.phone)) local.phone = "Usa 10 dígitos, sin espacios.";
    setErrors(local);
    if (Object.keys(local).length) return;
    setSaving(true);
    try {
      const { res, body } = await api<DeskEnrollment & ApiError>(`staff/gyms/${gymId}/members/`, {
        method: "POST",
        body: JSON.stringify({
          email: fields.email.trim(), first_name: fields.first_name.trim(), last_name: fields.last_name.trim(),
          phone: fields.phone, plan_id: fields.plan_id ? Number(fields.plan_id) : null,
        }),
      });
      if (res.ok && body) return setDone(body);
      const detail = (body?.detail ?? {}) as { fields?: Record<string, string[]>; member_id?: number };
      if (detail.fields) setErrors(Object.fromEntries(Object.entries(detail.fields).map(([k, v]) => [k, v[0]])));
      setFormError({ text: body?.message ?? "No pudimos registrar el alta.", memberId: detail.member_id });
    } catch {
      setFormError({ text: "No pudimos registrar el alta. Revisa tu conexión." });
    } finally {
      setSaving(false);
    }
  };

  const resend = async () => {
    if (!done) return;
    setResent("");
    const { res, body } = await api<DeskEnrollment & ApiError>(`staff/members/${done.member_id}/invite/`, { method: "POST" });
    if (res.ok && body) {
      setDone(body);
      setResent(`Reenviamos el correo a ${body.email}.`);
    } else setResent(body?.message ?? "No pudimos reenviar el correo.");
  };

  const error = (key: keyof Fields) =>
    errors[key] ? <span className="mt-1 block text-sm text-red-400" id={`desk-${key}-error`}>{errors[key]}</span> : null;
  const input = (key: keyof Fields, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="label">
      {label}
      <input className="input mt-2 w-full" value={fields[key]} aria-invalid={!!errors[key]}
        aria-describedby={errors[key] ? `desk-${key}-error` : undefined} onChange={(e) => set(key, e.target.value)} {...props} />
      {error(key)}
    </label>
  );
  const step = done ? 1 : 0;

  return (
    <section className="panel grid max-w-3xl gap-5">
      <ol className="flex flex-wrap gap-3" aria-label="Pasos del alta">
        {STAGES.map((stage, i) => (
          <li className={`badge ${i < step ? "status-success" : ""}`} key={stage} aria-current={step === i ? "step" : undefined}>
            {i < step && <Check size={14} aria-hidden />} {i + 1}. {stage}
          </li>
        ))}
      </ol>

      {!done ? (
        <form className="grid gap-4" onSubmit={submit} noValidate>
          <p className="muted">
            Captura los datos del cliente. Al guardar le llega un correo para crear su cuenta, aceptar el aviso de privacidad y el
            contrato y registrar su tarjeta. Queda inscrito cuando se confirma el pago.
          </p>
          {input("email", "Correo del cliente", { type: "email", autoComplete: "off", required: true })}
          <div className="grid gap-4 sm:grid-cols-2">
            {input("first_name", "Nombre", { required: true })}
            {input("last_name", "Apellidos", { required: true })}
          </div>
          {input("phone", "Teléfono (opcional)", { inputMode: "numeric", maxLength: 10, placeholder: "10 dígitos" })}
          <label className="label">
            Plan que eligió
            <select className="input mt-2 w-full" value={fields.plan_id} onChange={(e) => set("plan_id", e.target.value)}
              aria-invalid={!!errors.plan_id} aria-describedby={errors.plan_id ? "desk-plan_id-error" : undefined}>
              <option value="">Que lo elija en la app</option>
              {(plans ?? []).map((p) => (
                <option key={p.id} value={p.id}>{p.name} · {mxn(p.price)}</option>
              ))}
            </select>
            {plans === null && <span className="caption">Cargando planes…</span>}
            {plans?.length === 0 && <span className="caption">No hay planes a la venta en esta sucursal.</span>}
            {error("plan_id")}
          </label>
          {formError && (
            <p role="alert" className="notice">
              {formError.text}{" "}
              {formError.memberId && <Link className="underline" href={`/admin/socios/${formError.memberId}`}>Ver socio</Link>}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button className="primary" disabled={saving}>{saving ? "Guardando…" : "Guardar y continuar"}</button>
            <Link href={directory} className="quiet">Cancelar</Link>
          </div>
        </form>
      ) : (
        <div className="grid gap-5">
          <div className="card grid gap-2">
            <h3 className="flex items-center gap-2 font-semibold"><ScanFace size={18} aria-hidden /> Identificación</h3>
            {done.verification_status === "verified" ? (
              <p className="muted">Su identidad ya está validada.</p>
            ) : (
              <>
                <p className="muted">Toma su foto y su identificación ahora, mientras está en mostrador.</p>
                <Link className="primary w-fit" href={`/admin/socios/${done.member_id}/validar`}>Capturar identificación</Link>
              </>
            )}
          </div>
          <div className="card grid gap-2">
            <h3 className="flex items-center gap-2 font-semibold"><Mail size={18} aria-hidden /> Correo al socio</h3>
            <p>
              Le enviamos a <strong>{done.email}</strong> la liga para {done.has_account ? "entrar con su cuenta" : "crear su cuenta con ese correo"},
              {done.plan ? ` revisar su plan (${done.plan.name}),` : " elegir su plan,"} aceptar los documentos y registrar su tarjeta.
            </p>
            <p className="caption">Si no le llega en unos minutos, que revise spam o promociones, o reenvíalo.</p>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className="secondary" onClick={() => void resend()}>Reenviar correo</button>
              {resent && <p role="status" className="caption">{resent}</p>}
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link className="secondary" href={`/admin/socios/${done.member_id}`}>Ver socio</Link>
            <button type="button" className="quiet" onClick={() => { setDone(null); setFields(EMPTY); setResent(""); }}>Nueva inscripción</button>
            <Link className="quiet" href={directory}>Volver al directorio</Link>
          </div>
        </div>
      )}
    </section>
  );
}
