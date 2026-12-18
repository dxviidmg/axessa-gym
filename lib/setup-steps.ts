import type { SetupStep, SetupStepKey } from "./api/types";

// Textos y destino de cada paso de la guía de configuración inicial. El estado (completo,
// pendiente, etc.) lo calcula el servidor en GET /api/staff/gyms/{id}/setup/.
// `target`: sección de la sucursal (/admin/s/{id}/{branch}) o de la organización
// (/admin/organizacion/{org}) donde se configura (docs/12), o nada cuando el owner no lo
// configura (pagos y lectores los carga Axessa).
export type StepTarget = { branch: string } | { org: string } | null;

export const STEP_INFO: Record<SetupStepKey, { title: string; text: string; target: StepTarget }> = {
  general: { title: "Datos generales", text: "Dirección, contacto y zona horaria de la sucursal.", target: { branch: "datos" } },
  billing_policies: { title: "Reglas del plan", text: "Cómo cobras cada tipo de plan: mes a mes, con plazo forzoso o en un solo pago.", target: { branch: "planes" } },
  charge_concepts: { title: "Cobros del plan", text: "Lo que cobras: inscripción, mensualidad, mantenimiento…", target: { branch: "planes" } },
  plans: { title: "Planes", text: "Primero define precio, cobros, invitados y cupo. Después configura accesos y planes permitidos.", target: { branch: "planes" } },
  contract: { title: "Contrato y aviso de privacidad", text: "Publica el aviso de privacidad (se acepta antes de capturar identificación y foto) y el contrato con su anexo (se acepta al pagar).", target: { branch: "documentos" } },
  schedule: { title: "Horarios y áreas de acceso", text: "Qué áreas tiene tu gimnasio y en qué horario abre cada una. Puedes hacerlo después de activar.", target: { branch: "areas" } },
  payments: { title: "Pagos con Stripe", text: "Axessa carga las llaves de Stripe de tu organización. Cuando estén listas, vuelve a verificar.", target: null },
  staff: { title: "Personal", text: "Invita a tu gerente y recepcionistas. Puedes hacerlo después de activar.", target: { org: "personal" } },
  devices: { title: "Lectores y gateway", text: "Axessa instala y vincula los lectores de acceso de tu sucursal.", target: null },
};

export const STATUS_LABEL: Record<SetupStep["status"], string> = {
  pending: "Pendiente",
  complete: "Completo",
  needs_review: "Requiere revisión",
  skipped: "Omitido",
  managed_by_axessa: "Lo configura Axessa",
};

const isOpen = (step: SetupStep) => step.status === "pending" || step.status === "needs_review";

// Agrupa requisitos técnicos sin darlos por completos: todos deben estar confirmados.
export function visibleSetupSteps(steps: SetupStep[]): SetupStep[] {
  const planKeys = new Set<SetupStepKey>(['plans', 'billing_policies', 'charge_concepts']);
  const parts = steps.filter(step => planKeys.has(step.key));
  if (!parts.length) return steps;
  const pending = parts.find(step => step.status === 'needs_review') ?? parts.find(isOpen);
  const grouped: SetupStep = {
    ...parts[0], key: 'plans', required: parts.some(step => step.required), skippable: false,
    status: pending?.status ?? (parts.every(step => step.status === 'complete' || step.status === 'skipped') ? 'complete' : 'pending'),
    pending_reason: pending ? 'Crea tu plan y completa sus cobros y reglas en el mismo flujo.' : null,
  };
  const rest = steps.filter(step => !planKeys.has(step.key));
  const general = rest.findIndex(step => step.key === 'general');
  rest.splice(general + 1, 0, grouped);
  return rest;
}

// Siguiente paso que puede atender el owner: primero los obligatorios, luego los recomendados.
// Los que dependen de Axessa (sin destino en el portal) no cuentan como "siguiente".
export function nextStep(steps: SetupStep[]): SetupStep | null {
  const actionable = steps.filter((step) => isOpen(step) && STEP_INFO[step.key].target !== null);
  return actionable.find((step) => step.required) ?? actionable[0] ?? null;
}

export const stepHref = (target: StepTarget, gymId: number | string) =>
  !target ? null : "branch" in target ? `/admin/s/${gymId}/${target.branch}` : `/admin/organizacion/${target.org}`;
