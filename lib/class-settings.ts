import type { ClassDuration, ClassSettings, ClassSettingsInput } from "./api/types";

// Tiempos de reserva de clases por sucursal (D-64, docs/13 §5). Iguales para todas las clases
// de la sucursal. Límites y corte según la propuesta de contrato (ClassSettings en openapi.yaml);
// el servidor debe aplicar las mismas reglas.

export type Unit = ClassDuration["unit"];
export const UNIT_LABEL: Record<Unit, [string, string]> = { minutes: ["minuto", "minutos"], hours: ["hora", "horas"], days: ["día", "días"] };
const MINUTES: Record<Unit, number> = { minutes: 1, hours: 60, days: 1440 };

export const LIMITS = {
  open: { min: 60, max: 60 * 1440 },
  cancel: { max: 7 * 1440 },
};

export const toMinutes = (d: ClassDuration) => d.value * MINUTES[d.unit];

export const formatDuration = (d: ClassDuration) => (d.value === 0 ? "al inicio" : `${d.value} ${UNIT_LABEL[d.unit][d.value === 1 ? 0 : 1]} antes`);

export const isConfigured = (s: ClassSettings | null): s is ClassSettings & { [K in "open_before" | "close_before" | "cancel_before"]: ClassDuration } =>
  Boolean(s?.open_before && s.close_before && s.cancel_before);

export type SettingsErrors = Partial<Record<"open_before" | "close_before" | "cancel_before" | "reason", string>>;

export function validateSettings(input: ClassSettingsInput, configured: boolean): SettingsErrors {
  const errors: SettingsErrors = {};
  const whole = (d: ClassDuration | undefined) => d && Number.isInteger(d.value) && d.value >= 0 && d.unit in MINUTES;
  for (const key of ["open_before", "close_before", "cancel_before"] as const)
    if (!whole(input[key])) errors[key] = "Escribe un número entero y elige la unidad.";
  if (errors.open_before || errors.close_before || errors.cancel_before) return errors;
  const open = toMinutes(input.open_before);
  const close = toMinutes(input.close_before);
  const cancel = toMinutes(input.cancel_before);
  if (open < LIMITS.open.min) errors.open_before = "Abre las reservas al menos 1 hora antes.";
  else if (open > LIMITS.open.max) errors.open_before = "El máximo es 60 días antes.";
  if (close >= open) errors.close_before = "Las reservas deben cerrar después de abrir: usa menos tiempo que la apertura.";
  if (cancel > LIMITS.cancel.max) errors.cancel_before = "El máximo es 7 días antes.";
  if (configured && !input.reason?.trim()) errors.reason = "Escribe el motivo del cambio.";
  return errors;
}

// Momentos de corte para una clase que empieza en `start`.
export function bookingWindow(start: Date, s: { open_before: ClassDuration; close_before: ClassDuration; cancel_before: ClassDuration }) {
  const minus = (d: ClassDuration) => new Date(start.getTime() - toMinutes(d) * 60000);
  return { opensAt: minus(s.open_before), closesAt: minus(s.close_before), cancelUntil: minus(s.cancel_before) };
}

// ¿Se puede reservar en este momento? (sin contar lugares ni requisitos del plan, que valida el servidor)
export const canBookAt = (now: Date, w: ReturnType<typeof bookingWindow>) => w.opensAt <= now && now < w.closesAt;
export const canCancelAt = (now: Date, w: ReturnType<typeof bookingWindow>) => now < w.cancelUntil;
