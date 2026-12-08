import type { BillingPolicy, BillingPolicyInput, BillingPolicyKind, RecurringRules } from "./api/types";
// Políticas de cobro (D-54, RN-83, RN-84): textos para el owner, formulario y validación.
// El servidor vuelve a validar todo; esto solo evita enviar algo que seguro va a rechazar.
export const KIND_INFO: Record<BillingPolicyKind, { title: string; text: string }> = {
  recurring: {
    title: "Recurrente",
    text: "Se cobra cada mes a la tarjeta guardada hasta que el socio se da de baja. Puede tener plazo forzoso.",
  },
  one_time: {
    title: "Pago único",
    text: "Se paga una vez por un tiempo de vigencia (10 días, un año…). Sin reintentos ni suspensión por falta de pago.",
  },
};
export const FAILURE_MODE = {
  same_charge: { title: "Cada intento fallido cuenta", text: "Se acumulan los intentos fallidos. El socio conserva el acceso hasta terminar su gracia." },
  distinct_months: { title: "Cada mes sin pagar cuenta", text: "Se cuentan meses sin pagar. Alcanzar el límite no recorta la gracia." },
} as const;
export const RECONNECTION = {
  calendar_year: { title: "Hasta fin de año", text: "Puede reconectarse hasta el 31 de diciembre del año en que se suspendió." },
  from_enrollment: { title: "Contado desde su inscripción", text: "El periodo para reconectarse se cuenta desde la fecha en que se inscribió." },
  from_suspension: { title: "Contado desde la suspensión", text: "El periodo para reconectarse se cuenta desde la fecha de la suspensión." },
} as const;
export const PENALTY = {
  percent_remaining: "Porcentaje de las mensualidades que faltan",
  fixed: "Monto fijo",
} as const;
export const TERM_END = {
  continue: { title: "Sigue mes a mes", text: "Al cumplir el plazo sigue cobrándose, ya sin plazo forzoso." },
  end: { title: "Termina", text: "Al cumplir el plazo la suscripción termina; para seguir debe contratar de nuevo." },
} as const;
// Estado del formulario: todo en texto para que los campos empiecen vacíos (D-53).
export type PolicyForm = {
  name: string;
  kind: BillingPolicyKind | "";
  window_start_day: string;
  window_end_day: string;
  retry_days: string;
  grace_days: string;
  max_failures: string;
  failure_mode: RecurringRules["failure_mode"] | "";
  void_on_suspend: "yes" | "no" | "";
  reconnection_reference: NonNullable<RecurringRules["reconnection_reference"]> | "";
  reconnection_enabled: "yes" | "no" | "";
  reconnection_price: string;
  notice_days: string;
  finish_cancel_at_desk: "yes" | "no" | "";
  has_term: "yes" | "no" | "";
  term_months: string;
  penalty_type: "fixed" | "percent_remaining" | "";
  penalty_value: string;
  at_term_end: "continue" | "end" | "";
  validity_value: string;
  validity_unit: "days" | "months" | "";
  allow_extra_days: "yes" | "no" | "";
};
export const EMPTY_FORM: PolicyForm = {
  name: "",
  kind: "",
  window_start_day: "",
  window_end_day: "",
  retry_days: "",
  grace_days: "",
  max_failures: "",
  failure_mode: "",
  void_on_suspend: "",
  reconnection_reference: "",
  reconnection_enabled: "",
  reconnection_price: "",
  notice_days: "",
  finish_cancel_at_desk: "",
  has_term: "",
  term_months: "",
  penalty_type: "",
  penalty_value: "",
  at_term_end: "",
  validity_value: "",
  validity_unit: "",
  allow_extra_days: "",
};
const yesNo = (value: boolean): "yes" | "no" => (value ? "yes" : "no");
export function toForm(policy: BillingPolicy): PolicyForm {
  const r = policy.recurring;
  const o = policy.one_time;
  const term = r?.minimum_term ?? null;
  return {
    ...EMPTY_FORM,
    name: policy.name,
    kind: policy.kind,
    ...(r && {
      window_start_day: String(r.window_start_day),
      window_end_day: String(r.window_end_day),
      retry_days: r.retry_days.join(", "),
      grace_days: String(r.grace_days),
      max_failures: String(r.max_failures),
      failure_mode: r.failure_mode,
      void_on_suspend: yesNo(r.void_on_suspend),
      reconnection_reference: r.reconnection_reference ?? "",
      reconnection_enabled: yesNo(r.reconnection_enabled ?? r.reconnection_reference !== null),
      reconnection_price: r.reconnection_price == null ? "" : String(r.reconnection_price / 100),
      notice_days: String(r.notice_days),
      finish_cancel_at_desk: yesNo(r.finish_cancel_at_desk),
      has_term: term ? "yes" : "no",
      ...(term && {
        term_months: String(term.months),
        penalty_type: term.penalty_type,
        penalty_value: String(term.penalty_type === "fixed" ? term.penalty_value / 100 : term.penalty_value),
        at_term_end: term.at_term_end,
      }),
    }),
    ...(o && {
      validity_value: String(o.validity_value),
      validity_unit: o.validity_unit,
      allow_extra_days: yesNo(o.allow_extra_days),
    }),
  };
}
const int = (value: string) => (/^\d+$/.test(value.trim()) ? Number(value) : NaN);
// Errores por campo (llave del formulario → mensaje). Vacío = se puede enviar.
export function validatePolicy(form: PolicyForm): Record<string, string> {
  const errors: Record<string, string> = {};
  const need = (key: keyof PolicyForm, message: string) => {
    if (!String(form[key]).trim()) errors[key] = message;
  };
  need("name", "Escribe un nombre para la política.");
  need("kind", "Elige el tipo de cobro.");
  if (form.kind === "recurring") {
    const start = int(form.window_start_day);
    const end = int(form.window_end_day);
    if (!(start >= 1 && start <= 28)) errors.window_start_day = "Elige un día del 1 al 28.";
    if (!(end >= 1 && end <= 28)) errors.window_end_day = "Elige un día del 1 al 28.";
    else if (start >= 1 && end < start) errors.window_end_day = "Debe ser igual o posterior al día de inicio.";
    const retries = form.retry_days.split(",").map((day) => day.trim()).filter(Boolean);
    if (!retries.length) errors.retry_days = "Indica al menos un día de intento.";
    else if (!retries.every((day) => int(day) >= (start || 1) && int(day) <= (end || 28)))
      errors.retry_days = "Los días de intento deben estar dentro de la ventana.";
    const grace = int(form.grace_days);
    if (!(grace >= 0 && grace <= 10)) errors.grace_days = "De 0 a 10 días.";
    if (!(int(form.max_failures) >= 1)) errors.max_failures = "Al menos 1.";
    need("failure_mode", "Elige cómo se cuentan las fallas.");
    need("void_on_suspend", "Elige qué pasa con los cargos al suspender.");
    need("reconnection_enabled", "Indica si existe reconexión.");
    if (form.reconnection_enabled === "yes") {
      need("reconnection_reference", "Elige hasta cuándo puede reconectarse.");
      if (!form.reconnection_price.trim() || !Number.isFinite(Number(form.reconnection_price)) || Number(form.reconnection_price) < 0) errors.reconnection_price = "Escribe un precio de 0 o más.";
    }
    if (!(int(form.notice_days) >= 0)) errors.notice_days = "Indica los días de aviso (0 o más).";
    need("finish_cancel_at_desk", "Elige cómo se completa la baja.");
    need("has_term", "Indica si tiene plazo forzoso.");
    if (form.has_term === "yes") {
      if (!(int(form.term_months) >= 1)) errors.term_months = "Al menos 1 mes.";
      need("penalty_type", "Elige el tipo de penalización.");
      const penalty = Number(form.penalty_value);
      if (form.penalty_value.trim() === "" || !Number.isFinite(penalty) || penalty < 0) errors.penalty_value = "Indica la penalización.";
      else if (form.penalty_type === "percent_remaining" && penalty > 100) errors.penalty_value = "De 0 a 100 %.";
      need("at_term_end", "Elige qué pasa al cumplir el plazo.");
    }
  }
  if (form.kind === "one_time") {
    if (!(int(form.validity_value) >= 1)) errors.validity_value = "Indica la vigencia (1 o más).";
    need("validity_unit", "Elige días o meses.");
    need("allow_extra_days", "Indica si se pueden comprar días extra.");
  }
  return errors;
}
// Cuerpo de POST/PUT. Llamar solo si validatePolicy no devolvió errores.
export function toInput(form: PolicyForm): BillingPolicyInput {
  const recurring = form.kind === "recurring";
  return {
    name: form.name.trim(),
    kind: form.kind as BillingPolicyKind,
    recurring: recurring
      ? {
          window_start_day: int(form.window_start_day),
          window_end_day: int(form.window_end_day),
          retry_days: [...new Set(form.retry_days.split(",").map(int).filter(Number.isFinite))].sort((a, b) => a - b),
          grace_days: int(form.grace_days),
          max_failures: int(form.max_failures),
          failure_mode: form.failure_mode as RecurringRules["failure_mode"],
          void_on_suspend: form.void_on_suspend === "yes",
          reconnection_reference: form.reconnection_enabled === "yes" ? form.reconnection_reference as RecurringRules["reconnection_reference"] : null,
          reconnection_enabled: form.reconnection_enabled === "yes",
          reconnection_price: form.reconnection_enabled === "yes" ? Math.round(Number(form.reconnection_price) * 100) : null,
          notice_days: int(form.notice_days),
          finish_cancel_at_desk: form.finish_cancel_at_desk === "yes",
          minimum_term:
            form.has_term === "yes"
              ? {
                  months: int(form.term_months),
                  penalty_type: form.penalty_type as "fixed" | "percent_remaining",
                  // Monto fijo en centavos; porcentaje tal cual.
                  penalty_value: form.penalty_type === "fixed" ? Math.round(Number(form.penalty_value) * 100) : Math.round(Number(form.penalty_value)),
                  at_term_end: form.at_term_end as "continue" | "end",
                }
              : null,
        }
      : null,
    one_time: recurring
      ? null
      : { validity_value: int(form.validity_value), validity_unit: form.validity_unit as "days" | "months", allow_extra_days: form.allow_extra_days === "yes" },
  };
}
// Resumen en una línea para la lista.
export function summary(policy: BillingPolicy): string {
  const r = policy.recurring;
  if (r) {
    const term = r.minimum_term
      ? `plazo forzoso de ${r.minimum_term.months} meses`
      : "sin plazo forzoso";
    return `Cobra del día ${r.window_start_day} al ${r.window_end_day} · ${r.max_failures} fallas, respetando ${r.grace_days} días de gracia · ${term}`;
  }
  const o = policy.one_time!;
  const unit = o.validity_unit === "days" ? (o.validity_value === 1 ? "día" : "días") : o.validity_value === 1 ? "mes" : "meses";
  return `Vigencia de ${o.validity_value} ${unit} · ${o.allow_extra_days ? "permite días extra" : "sin días extra"}`;
}
