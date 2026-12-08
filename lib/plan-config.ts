import type { BillingCalendar, Plan, PlanInput } from "./api/types";

// Alta de planes (D-55, D-56): formulario por pasos, validación, textos de ayuda y resumen.
// El servidor vuelve a validar todo y es quien cotiza importes y fechas exactas.

export const money = (cents: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(cents / 100);

// Todo en texto para que los campos empiecen vacíos (D-53). "" = sin responder.
export type PlanForm = {
  name: string;
  kind: "recurring" | "one_time" | "";
  validity_value: string;
  validity_unit: "days" | "months" | "";
  has_term: "yes" | "no" | "";
  term_months: string;
  penalty_type: "fixed" | "percent_remaining" | "";
  penalty_value: string;
  at_term_end: "continue" | "end" | "";
  visits: "unlimited" | "limited" | "";
  access_limit: string;
  guests: "yes" | "no" | "";
  guest_quantity: string;
  max_members: string;
  price: string;
  enrollment: "yes" | "no" | "";
  enrollment_price: string;
  maintenance: "yes" | "no" | "";
  maintenance_price: string;
  maintenance_interval: string;
  maintenance_offset: string;
  reconnection: "yes" | "no" | "";
  reconnection_price: string;
  reconnection_reference: "calendar_year" | "from_enrollment" | "from_suspension" | "";
  extra_days: "yes" | "no" | "";
  extra_day_price: string;
  grace_days: string;
  void_on_suspend: "yes" | "no" | "";
  notice_days: string;
  finish_cancel_at_desk: "yes" | "no" | "";
};

export const EMPTY_PLAN: PlanForm = {
  name: "", kind: "", validity_value: "", validity_unit: "", has_term: "", term_months: "", penalty_type: "",
  penalty_value: "", at_term_end: "", visits: "", access_limit: "", guests: "", guest_quantity: "", max_members: "",
  price: "", enrollment: "", enrollment_price: "", maintenance: "", maintenance_price: "", maintenance_interval: "",
  maintenance_offset: "", reconnection: "", reconnection_price: "", reconnection_reference: "", extra_days: "",
  extra_day_price: "", grace_days: "", void_on_suspend: "", notice_days: "", finish_cancel_at_desk: "",
};

export type StepId = "type" | "includes" | "price" | "rules" | "review";

export const STEP_TITLE: Record<StepId, string> = {
  type: "¿Qué tipo de plan es?",
  includes: "¿Qué incluye?",
  price: "¿Cuánto cuesta?",
  rules: "¿Qué pasa si no paga o se quiere ir?",
  review: "Revisión",
};

// El pago único no tiene reintentos ni baja: se salta el paso de reglas.
export const stepsFor = (kind: PlanForm["kind"]): StepId[] =>
  kind === "one_time" ? ["type", "includes", "price", "review"] : ["type", "includes", "price", "rules", "review"];

// Textos del botón ⓘ de cada campo.
export const INFO: Partial<Record<keyof PlanForm | "attempt_days", string>> = {
  name: "Así lo verán tus socios en la app y en recepción. Ej. \"Mensual\", \"Anual prepagado\".",
  kind: "Mensualidad: se cobra cada mes a la tarjeta guardada hasta que se da de baja. Pago único: paga una vez por un tiempo (10 días, 1 año) y no hay cobros automáticos.",
  validity_value: "Cuánto tiempo da acceso el pago, contado desde el día en que se paga. Para un pase de día: 1 día y 1 visita.",
  has_term: "Un tiempo mínimo de permanencia. Si cancela antes, paga una penalización.",
  penalty_value: "Monto fijo en pesos, o porcentaje de las mensualidades que le faltan para cumplir el plazo.",
  at_term_end: "Qué pasa cuando cumple el plazo: sigue pagando mes a mes, ya sin plazo, o la membresía termina.",
  visits: "Cuántas veces puede entrar el socio. En mensualidad se renuevan cada mes; en pago único son para toda la vigencia.",
  guests: "Pases para que el socio traiga a alguien. En mensualidad se renuevan cada mes; en pago único son para toda la vigencia. El invitado se registra y se valida en recepción.",
  max_members: "Cuántos socios pueden tener este plan a la vez. Vacío = sin límite.",
  price: "En mensualidad, lo que paga cada mes. En pago único, lo que paga por todo el periodo. $0 es válido.",
  enrollment: "Se cobra una sola vez al inscribirse. Si lo incluyes gratis, elige Sí con $0: así queda registrado.",
  maintenance: "Cobro periódico aparte del precio (por ejemplo, anual). Si lo incluyes gratis, elige Sí con $0.",
  maintenance_offset: "Mensualidad: se cuenta desde el primer corte después del alta. Pago único: desde el día del alta. 0 = en ese momento.",
  maintenance_interval: "Cada cuántos meses se vuelve a cobrar mientras el plan esté vigente.",
  reconnection: "Si un socio suspendido quiere volver sin inscribirse de nuevo. Puede costar $0.",
  reconnection_reference: "Hasta cuándo puede reconectarse pagando; después tendría que inscribirse otra vez.",
  extra_days: "Cuando se le acaba la vigencia, el socio puede pagar días adicionales. Corren desde el día del pago y no dan visitas ni invitados nuevos.",
  grace_days: "Días que conserva el acceso después del último intento de cobro fallido. Al terminar, se suspende. 0 = se suspende ese mismo día.",
  void_on_suspend: "Al suspenderse, ¿lo que no pagó se le sigue debiendo (lo paga para reconectarse) o se le perdona?",
  notice_days: "Con cuántos días de anticipación debe avisar que se da de baja. Si avisa a tiempo antes del corte, ya no se le cobra el siguiente mes.",
  finish_cancel_at_desk: "En recepción: el staff revisa adeudos y penalización y confirma la baja. Automática: se completa sola al cumplirse el aviso.",
  attempt_days: "Días del mes en que se intenta cobrar las mensualidades, separados por coma. El primero es el corte. Ej. con 1, 10, 28: se cobra el día 1; si falla, se reintenta el 10 y el 28. Si falla el día 28 (tercer intento), el socio se suspende al terminar su gracia.",
};

const isMoney = (value: string) => /^\d+(\.\d{1,2})?$/.test(value.trim());
const isInt = (value: string, min: number) => /^\d+$/.test(value.trim()) && Number(value) >= min;
const cents = (value: string) => Math.round(Number(value) * 100);

export function stepErrors(form: PlanForm, step: StepId, calendar: BillingCalendar | null): Record<string, string> {
  const errors: Record<string, string> = {};
  const need = (key: keyof PlanForm, message = "Elige una opción.") => {
    if (!form[key].trim()) errors[key] = message;
  };
  const amount = (key: keyof PlanForm) => {
    if (!isMoney(form[key])) errors[key] = "Escribe un monto de 0 o más, con hasta 2 decimales.";
  };
  const whole = (key: keyof PlanForm, min: number, message = `Escribe un número entero de ${min} o más.`) => {
    if (!isInt(form[key], min)) errors[key] = message;
  };
  const recurring = form.kind === "recurring";

  if (step === "type") {
    need("name", "Escribe el nombre del plan.");
    need("kind");
    if (recurring && !calendar?.attempt_days.length)
      errors.kind = "Antes de crear una mensualidad, define el calendario de cobro de la sucursal (arriba).";
    if (form.kind === "one_time") {
      whole("validity_value", 1);
      need("validity_unit");
    }
    if (recurring) {
      need("has_term");
      if (form.has_term === "yes") {
        whole("term_months", 1);
        need("penalty_type");
        if (!isMoney(form.penalty_value)) errors.penalty_value = "Escribe la penalización.";
        else if (form.penalty_type === "percent_remaining" && Number(form.penalty_value) > 100) errors.penalty_value = "De 0 a 100 %.";
        need("at_term_end");
      }
    }
  }

  if (step === "includes") {
    need("visits");
    if (form.visits === "limited") whole("access_limit", 1);
    need("guests");
    if (form.guests === "yes") whole("guest_quantity", 1);
    if (form.max_members.trim()) whole("max_members", 1);
  }

  if (step === "price") {
    amount("price");
    need("enrollment");
    if (form.enrollment === "yes") amount("enrollment_price");
    need("maintenance");
    if (form.maintenance === "yes") {
      amount("maintenance_price");
      whole("maintenance_interval", 1);
      whole("maintenance_offset", 0, "Escribe 0 o más meses.");
    }
    if (recurring) {
      need("reconnection");
      if (form.reconnection === "yes") {
        amount("reconnection_price");
        need("reconnection_reference");
      }
    } else {
      need("extra_days");
      if (form.extra_days === "yes") amount("extra_day_price");
    }
  }

  if (step === "rules" && recurring) {
    if (!isInt(form.grace_days, 0) || Number(form.grace_days) > 10) errors.grace_days = "De 0 a 10 días.";
    need("void_on_suspend");
    whole("notice_days", 0, "Escribe 0 o más días.");
    need("finish_cancel_at_desk");
  }
  return errors;
}

export const allErrors = (form: PlanForm, calendar: BillingCalendar | null) =>
  stepsFor(form.kind).reduce<Record<string, string>>((all, step) => ({ ...all, ...stepErrors(form, step, calendar) }), {});

// Cuerpo de POST/PUT. Solo se envía lo que aplica a la forma de pago elegida.
export function planInput(form: PlanForm): PlanInput {
  const recurring = form.kind === "recurring";
  return {
    name: form.name.trim(),
    price: cents(form.price),
    access_limit: form.visits === "limited" ? Number(form.access_limit) : null,
    max_members: form.max_members.trim() ? Number(form.max_members) : null,
    enrollment: form.enrollment === "yes" ? { amount: cents(form.enrollment_price) } : null,
    maintenance:
      form.maintenance === "yes"
        ? { amount: cents(form.maintenance_price), interval_months: Number(form.maintenance_interval), offset_months: Number(form.maintenance_offset) }
        : null,
    guests: form.guests === "yes" ? { quantity: Number(form.guest_quantity) } : null,
    extra_day_price: !recurring && form.extra_days === "yes" ? cents(form.extra_day_price) : null,
    billing: recurring
      ? {
          kind: "recurring",
          recurring: {
            grace_days: Number(form.grace_days),
            void_on_suspend: form.void_on_suspend === "yes",
            reconnection_enabled: form.reconnection === "yes",
            reconnection_price: form.reconnection === "yes" ? cents(form.reconnection_price) : null,
            reconnection_reference: form.reconnection === "yes" ? (form.reconnection_reference as "calendar_year") : null,
            notice_days: Number(form.notice_days),
            finish_cancel_at_desk: form.finish_cancel_at_desk === "yes",
            minimum_term:
              form.has_term === "yes"
                ? {
                    months: Number(form.term_months),
                    penalty_type: form.penalty_type as "fixed",
                    penalty_value: form.penalty_type === "fixed" ? cents(form.penalty_value) : Math.round(Number(form.penalty_value)),
                    at_term_end: form.at_term_end as "continue",
                  }
                : null,
          },
          one_time: null,
        }
      : {
          kind: "one_time",
          recurring: null,
          one_time: { validity_value: Number(form.validity_value), validity_unit: form.validity_unit as "days", allow_extra_days: form.extra_days === "yes" },
        },
  };
}

const pesos = (value: number) => String(value / 100);
const yesNo = (value: boolean) => (value ? "yes" : "no");

export function planForm(plan: PlanInput): PlanForm {
  const r = plan.billing.recurring;
  const o = plan.billing.one_time;
  const term = r?.minimum_term ?? null;
  return {
    ...EMPTY_PLAN,
    name: plan.name,
    kind: plan.billing.kind,
    validity_value: o ? String(o.validity_value) : "",
    validity_unit: o?.validity_unit ?? "",
    has_term: r ? yesNo(Boolean(term)) : "",
    term_months: term ? String(term.months) : "",
    penalty_type: term?.penalty_type ?? "",
    penalty_value: term ? (term.penalty_type === "fixed" ? pesos(term.penalty_value) : String(term.penalty_value)) : "",
    at_term_end: term?.at_term_end ?? "",
    visits: plan.access_limit === null ? "unlimited" : "limited",
    access_limit: plan.access_limit?.toString() ?? "",
    guests: yesNo(Boolean(plan.guests)),
    guest_quantity: plan.guests?.quantity.toString() ?? "",
    max_members: plan.max_members?.toString() ?? "",
    price: pesos(plan.price),
    enrollment: yesNo(Boolean(plan.enrollment)),
    enrollment_price: plan.enrollment ? pesos(plan.enrollment.amount) : "",
    maintenance: yesNo(Boolean(plan.maintenance)),
    maintenance_price: plan.maintenance ? pesos(plan.maintenance.amount) : "",
    maintenance_interval: plan.maintenance?.interval_months.toString() ?? "",
    maintenance_offset: plan.maintenance?.offset_months.toString() ?? "",
    reconnection: r ? yesNo(r.reconnection_enabled) : "",
    reconnection_price: r?.reconnection_price != null ? pesos(r.reconnection_price) : "",
    reconnection_reference: r?.reconnection_reference ?? "",
    extra_days: o ? yesNo(o.allow_extra_days) : "",
    extra_day_price: plan.extra_day_price != null ? pesos(plan.extra_day_price) : "",
    grace_days: r ? String(r.grace_days) : "",
    void_on_suspend: r ? yesNo(r.void_on_suspend) : "",
    notice_days: r ? String(r.notice_days) : "",
    finish_cancel_at_desk: r ? yesNo(r.finish_cancel_at_desk) : "",
  };
}

// Bloqueado = ya tiene (o tuvo) al menos un socio, aunque haya pagado $0 (D-56).
export const isLocked = (plan: Plan) => plan.enrolled_count > 0;

export function statusLabel(plan: Plan): string {
  if (plan.status === "draft") return "Borrador";
  if (plan.status === "retired") return "Ya no se ofrece";
  return isLocked(plan) ? `En venta · bloqueado (${plan.enrolled_count} ${plan.enrolled_count === 1 ? "socio" : "socios"})` : "En venta";
}

// Calendario de cobro: "1, 10, 28" → [1, 10, 28].
export const parseDays = (text: string) =>
  [...new Set(text.split(",").map((day) => day.trim()).filter(Boolean).map(Number))].sort((a, b) => a - b);

export function calendarError(text: string): string | null {
  const parts = text.split(",").map((day) => day.trim()).filter(Boolean);
  if (!parts.length) return "Escribe al menos un día.";
  if (!parts.every((day) => /^\d+$/.test(day) && Number(day) >= 1 && Number(day) <= 28)) return "Usa días del 1 al 28, separados por coma.";
  return null;
}

export function explainCalendar(days: number[]): string {
  if (!days.length) return "";
  const [cut, ...retries] = days;
  const last = days[days.length - 1];
  const nth = days.length === 1 ? "el único intento" : `el intento ${days.length}`;
  return `Corte el día ${cut}: ahí se genera y se intenta cobrar la mensualidad.${retries.length ? ` Si falla, se reintenta el ${retries.join(" y el ")}.` : ""} Si falla el día ${last} (${nth}), el socio se suspende al terminar su gracia.`;
}

const unit = (value: number, kind: "days" | "months") =>
  kind === "days" ? (value === 1 ? "día" : "días") : value === 1 ? "mes" : "meses";

// Condiciones como las verá el socio. Importes exactos de hoy: los cotiza el servidor.
export function describePlan(plan: PlanInput, calendar: BillingCalendar | null): { label: string; text: string }[] {
  const r = plan.billing.recurring;
  const o = plan.billing.one_time;
  const rows: { label: string; text: string }[] = [];
  rows.push({
    label: "Precio",
    text: r
      ? `${money(plan.price)} al mes, cobrado a tu tarjeta.`
      : `${money(plan.price)} en un solo pago, por ${o!.validity_value} ${unit(o!.validity_value, o!.validity_unit)}.`,
  });
  rows.push({
    label: "Incluye",
    text: [
      plan.access_limit === null ? "Visitas ilimitadas" : `${plan.access_limit} visitas ${r ? "al mes" : "durante la vigencia"}`,
      plan.guests ? `${plan.guests.quantity} ${plan.guests.quantity === 1 ? "pase" : "pases"} de invitado ${r ? "al mes" : "durante la vigencia"}` : "sin pases de invitado",
      plan.max_members ? `cupo de ${plan.max_members} socios` : null,
    ]
      .filter(Boolean)
      .join(" · ") + ".",
  });
  rows.push({ label: "Inscripción", text: plan.enrollment ? (plan.enrollment.amount === 0 ? "Incluida sin costo." : `${money(plan.enrollment.amount)} al inscribirte.`) : "No aplica." });
  if (plan.maintenance) {
    const m = plan.maintenance;
    const start = r
      ? m.offset_months === 0 ? "en el primer corte después de tu alta" : `${m.offset_months} ${unit(m.offset_months, "months")} después del primer corte`
      : m.offset_months === 0 ? "el día de tu alta" : `${m.offset_months} ${unit(m.offset_months, "months")} después de tu alta`;
    rows.push({ label: "Mantenimiento", text: `${m.amount === 0 ? "Sin costo" : money(m.amount)}, cada ${m.interval_months} ${unit(m.interval_months, "months")}; el primero ${start}.` });
  } else rows.push({ label: "Mantenimiento", text: "No aplica." });
  if (r) {
    const days = calendar?.attempt_days ?? [];
    rows.push({
      label: "Hoy pagas",
      text: `La parte proporcional hasta el siguiente corte${plan.enrollment ? " y la inscripción" : ""}. El importe exacto lo calcula el sistema al contratar.`,
    });
    rows.push({
      label: "Si falla tu pago",
      text: `${days.length ? `Se intenta cobrar los días ${days.join(", ")}. ` : ""}Si falla el último intento, conservas el acceso ${r.grace_days} ${unit(r.grace_days, "days")} más y después se suspende. ${r.void_on_suspend ? "Lo no pagado se anula." : "Lo no pagado se te sigue debiendo."} ${r.reconnection_enabled ? `Puedes reconectarte por ${r.reconnection_price === 0 ? "$0" : money(r.reconnection_price ?? 0)}.` : "No hay reconexión: tendrías que inscribirte de nuevo."}`,
    });
    const term = r.minimum_term;
    rows.push({
      label: "Baja",
      text: `Avisa con ${r.notice_days} ${unit(r.notice_days, "days")} de anticipación; ${r.finish_cancel_at_desk ? "se completa en recepción" : "se completa sola"}. ${term ? `Plazo forzoso de ${term.months} ${unit(term.months, "months")}: si cancelas antes pagas ${term.penalty_type === "fixed" ? money(term.penalty_value) : `${term.penalty_value} % de lo que falta`}. Al cumplirlo ${term.at_term_end === "continue" ? "sigue mes a mes" : "termina"}.` : "Sin plazo forzoso."}`,
    });
  } else {
    rows.push({ label: "Hoy pagas", text: `${money(plan.price + (plan.enrollment?.amount ?? 0) + (plan.maintenance?.offset_months === 0 ? plan.maintenance.amount : 0))}. No hay cobros automáticos.` });
    rows.push({ label: "Al vencer", text: o!.allow_extra_days ? `Puedes pagar días extra a ${money(plan.extra_day_price ?? 0)} por día, desde el día del pago. No dan visitas ni invitados nuevos.` : "Para seguir, contratas de nuevo." });
  }
  return rows;
}
