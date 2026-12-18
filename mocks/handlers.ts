import { teamHandlers, mockTeam } from "./team-handlers";
import { planGuestHandlers, mockPlans } from "./plan-guest-handlers";
import { legalHandlers, mockLegalDocuments } from "./legal-handlers";
import { classHandlers } from "./class-handlers";
import { memberHandlers } from "./member-handlers";
import { brandHandlers } from "./brand-handlers";
import { partnerHandlers } from "./partner-handlers";
import { gymDetailsHandlers } from "./gym-details-handlers";
import { memberCounts } from "./world";
import { delay, http, HttpResponse } from "msw";

import catalogo from "./fixtures/staff-gyms/catalogo.json";
import setupIncompleto from "./fixtures/errors/setup-incompleto.json";
import limiteSucursales from "./fixtures/errors/limite-sucursales.json";
import sinPermiso from "./fixtures/errors/sin-permiso.json";
import type { BillingPolicy, BillingPolicyInput, GymCreate, GymSetup, Me } from "../lib/api/types";
import { toForm, validatePolicy } from "../lib/billing-policies";
import { mergedPolicies, savePolicy } from "./policy-store";
import { createdGyms, saveCreatedGym, withCreatedGyms } from "./created-gyms";
import { gymScenario, gymScenarioName, scenarioFor } from "./scenarios";

// Latencia simulada para ver los estados de carga de cada pantalla.
const LATENCY_MS = 300;

// Cambios hechos durante la sesión (omitir pagos, activar). Se pierden al recargar o al
// cambiar de escenario, igual que el resto de la simulación.
const setupOverrides = new Map<string, GymSetup>();

// Respuestas ya dadas por Idempotency-Key: repetir la petición no crea otra sucursal.
const createdByKey = new Map<string, unknown>();

// /api/me/ del escenario activo más las sucursales creadas en la simulación.
function currentMe(): { status: number; body: unknown } {
  const scenario = scenarioFor("me");
  if (scenario.status !== 200) return scenario;
  return { status: 200, body: withCreatedGyms(scenario.body as Me) };
}

// Validación mínima por campo para ver los errores en pantalla; el contrato completo lo valida el servidor.
function fieldErrors(data: Partial<GymCreate>): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!data.name?.trim()) errors.name = "Escribe el nombre de la sucursal.";
  if (!/^[0-9]{10}$/.test(data.phone ?? "")) errors.phone = "Ingresa 10 dígitos.";
  if (!/^[0-9]{5}$/.test(data.address?.postal_code ?? "")) errors.postal_code = "Ingresa 5 dígitos.";
  if (data.schedule && !data.schedule.open_24h && !data.schedule.days.some((day) => !day.closed))
    errors.schedule = "Selecciona al menos un día de operación.";
  return errors;
}

// Estado de la sucursal según su guía simulada (para el "mundo" de datos, mocks/world.ts).
export function gymSetupState(gymId: number): GymSetup["state"] | null {
  const setup = currentSetup(gymId);
  return setup.status === 200 ? (setup.body as GymSetup).state : null;
}

function currentSetup(gymId: number): { status: number; body: unknown } {
  const scenario = gymScenario("gym-setup", gymId);
  if (scenario.status !== 200) return scenario;
  const key = `${gymScenarioName("gym-setup", gymId)}:${gymId}`;
  let setup = setupOverrides.get(key) ?? { ...(scenario.body as GymSetup), gym_id: gymId };
  if (scenarioFor("team").status === 200) {
    const members = mockTeam().members.filter(m => m.gym_id === gymId && m.role !== "owner");
    const complete = members.some(m => m.status === "active");
    const invited = members.some(m => m.status === "invited");
    setup = {...setup, steps: setup.steps.map(step => step.key === "staff" ? {...step, required: false, status: complete ? "complete" : "pending", pending_reason: complete ? null : invited ? "Invitación pendiente de aceptación. Puedes continuar con la configuración." : "Invita a tu equipo cuando lo necesites. Este paso no bloquea la activación."} : step)};
  }
  if (setup.state === "draft" && mockPlans(gymId).some(plan => plan.status === "on_sale"))
    return {status: 200, body: withTotals(withLegal(gymId, {...setup, steps: setup.steps.map(step => ["plans", "billing_policies", "charge_concepts"].includes(step.key) ? {...step, status: "complete", pending_reason: null} : step)}))};
  return { status: 200, body: withTotals(withLegal(gymId, setup)) };
}

// Coherencia con documentos legales: con aviso y contrato vigentes, el paso queda completo.
function withLegal(gymId: number, setup: GymSetup): GymSetup {
  const docs = mockLegalDocuments(gymId);
  if (setup.state !== "draft" || !docs || docs.some(doc => doc.required && !doc.current)) return setup;
  return { ...setup, steps: setup.steps.map(step => step.key === "contract" ? { ...step, status: "complete", pending_reason: null } : step) };
}

function currentPolicies(gymId: number): { status: number; body: unknown } {
  const scenario = scenarioFor("billing-policies");
  if (scenario.status !== 200) return scenario;
  return { status: 200, body: mergedPolicies(scenario.body as BillingPolicy[], gymId) };
}

// Mismas validaciones que el formulario, con los nombres de campo del contrato.
function policyErrors(input: Partial<BillingPolicyInput>): Record<string, string> {
  const blockOk =
    (input.kind === "recurring" && input.recurring && input.one_time === null) ||
    (input.kind === "one_time" && input.one_time && input.recurring === null);
  if (!blockOk) return { kind: "El tipo de cobro no coincide con las reglas enviadas." };
  return validatePolicy(toForm({ ...(input as BillingPolicyInput), id: 0, version: 1, plans_count: 0, updated_at: "" }));
}

const validationError = (fields: Record<string, string>) =>
  HttpResponse.json({ code: "VALIDATION_ERROR", message: "Revisa los datos de la política.", detail: { fields } }, { status: 400 });

// Recalcula los contadores como lo haría el servidor (solo para que la simulación sea coherente).
function withTotals(setup: GymSetup): GymSetup {
  const required = setup.steps.filter((step) => step.required);
  const done = required.filter((step) => step.status === "complete" || step.status === "skipped").length;
  return { ...setup, required_done: done, required_total: required.length, can_activate: setup.state === "draft" && done === required.length };
}

// "*/api/..." coincide con cualquier NEXT_PUBLIC_API_URL. Los endpoints sin handler
// pasan al backend real (onUnhandledRequest: "bypass").
export const handlers = [
  ...teamHandlers,
  ...planGuestHandlers,
  ...legalHandlers,
  ...classHandlers,
  ...memberHandlers,
  ...brandHandlers,
  ...partnerHandlers,
  ...gymDetailsHandlers,
  http.get("*/api/me/", async () => {
    await delay(LATENCY_MS);
    const { status, body } = currentMe();
    return HttpResponse.json(body as object, { status });
  }),

  http.get("*/api/staff/gyms/", async () => {
    await delay(LATENCY_MS);
    const scenario = scenarioFor("staff-gyms");
    if (scenario.body !== null) return HttpResponse.json(scenario.body as object, { status: scenario.status });
    // Coherente con /api/me/: solo las sucursales asignadas a la cuenta simulada (incluye las creadas).
    const me = currentMe().body as Partial<Me> | null;
    const assigned = new Set(me?.staff?.gyms.map((gym) => gym.id) ?? []);
    // Estado de cada sucursal para el selector y el menú, coherente con su guía simulada.
    const state = (id: number) => {
      const setup = currentSetup(id);
      return setup.status === 200 ? { setup_state: (setup.body as GymSetup).state } : {};
    };
    // Socios y pendientes salen de los mismos datos que la lista de socios (0 en preparación).
    // Todas las sucursales simuladas son de la misma organización (la consola puede asistir a varias).
    const organization = { id: 1, name: "Bellwort" };
    return HttpResponse.json([...catalogo, ...createdGyms()].filter((gym) => assigned.has(gym.id)).map((gym) => ({ ...gym, ...memberCounts(gym.id), ...state(gym.id), organization })));
  }),

  http.post("*/api/staff/gyms/", async ({ request }) => {
    await delay(LATENCY_MS);
    const idempotencyKey = request.headers.get("Idempotency-Key") ?? "";
    const repeated = createdByKey.get(idempotencyKey);
    if (repeated) return HttpResponse.json(repeated as object, { status: 201 });
    const me = currentMe();
    if (me.status !== 200) return HttpResponse.json(me.body as object, { status: me.status });
    const { staff, tenant } = me.body as Me;
    if (staff?.role !== "owner") return HttpResponse.json(sinPermiso, { status: 403 });
    if (tenant && !tenant.can_create_gym) return HttpResponse.json(limiteSucursales, { status: 409 });
    const data = (await request.json().catch(() => ({}))) as Partial<GymCreate>;
    const fields = fieldErrors(data);
    if (Object.keys(fields).length)
      return HttpResponse.json(
        { code: "VALIDATION_ERROR", message: "Revisa los datos de la sucursal.", detail: { fields } },
        { status: 400 },
      );
    const gym = saveCreatedGym(data.name!.trim());
    if (idempotencyKey) createdByKey.set(idempotencyKey, gym);
    return HttpResponse.json(gym, { status: 201 });
  }),

  http.get("*/api/staff/gyms/:gymId/billing-policies/", async ({ params }) => {
    await delay(LATENCY_MS);
    const { status, body } = currentPolicies(Number(params.gymId));
    return HttpResponse.json(body as object, { status });
  }),

  http.post("*/api/staff/gyms/:gymId/billing-policies/", async ({ params, request }) => {
    await delay(LATENCY_MS);
    const gymId = Number(params.gymId);
    const current = currentPolicies(gymId);
    if (current.status !== 200) return HttpResponse.json(current.body as object, { status: current.status });
    const input = (await request.json().catch(() => ({}))) as Partial<BillingPolicyInput>;
    const fields = policyErrors(input);
    if (Object.keys(fields).length) return validationError(fields);
    const list = current.body as BillingPolicy[];
    const policy: BillingPolicy = {
      id: Math.max(100, ...list.map((item) => item.id)) + 1,
      name: input.name!.trim(),
      kind: input.kind!,
      version: 1,
      plans_count: 0,
      updated_at: new Date().toISOString(),
      recurring: input.recurring ?? null,
      one_time: input.one_time ?? null,
    };
    savePolicy(gymId, policy);
    return HttpResponse.json(policy, { status: 201 });
  }),

  http.put("*/api/staff/gyms/:gymId/billing-policies/:policyId/", async ({ params, request }) => {
    await delay(LATENCY_MS);
    const gymId = Number(params.gymId);
    const current = currentPolicies(gymId);
    if (current.status !== 200) return HttpResponse.json(current.body as object, { status: current.status });
    const existing = (current.body as BillingPolicy[]).find((item) => item.id === Number(params.policyId));
    if (!existing) return HttpResponse.json({ code: "NOT_FOUND", message: "La política no existe." }, { status: 404 });
    const input = (await request.json().catch(() => ({}))) as Partial<BillingPolicyInput>;
    if (input.kind !== existing.kind)
      return HttpResponse.json({ code: "POLICY_KIND_IMMUTABLE", message: "El tipo de cobro de una política no se puede cambiar. Crea una política nueva." }, { status: 409 });
    const fields = policyErrors(input);
    if (!input.reason?.trim()) fields.reason = "Escribe el motivo del cambio.";
    if (Object.keys(fields).length) return validationError(fields);
    const policy: BillingPolicy = {
      ...existing,
      name: input.name!.trim(),
      version: existing.version + 1,
      updated_at: new Date().toISOString(),
      recurring: input.recurring ?? null,
      one_time: input.one_time ?? null,
    };
    savePolicy(gymId, policy);
    return HttpResponse.json(policy);
  }),

  http.get("*/api/staff/gyms/:gymId/setup/", async ({ params }) => {
    await delay(LATENCY_MS);
    const { status, body } = currentSetup(Number(params.gymId));
    return HttpResponse.json(body as object, { status });
  }),

  http.post("*/api/staff/gyms/:gymId/setup/:step/skip/", async ({ params, request }) => {
    await delay(LATENCY_MS);
    const gymId = Number(params.gymId);
    const current = currentSetup(gymId);
    if (current.status !== 200) return HttpResponse.json(current.body as object, { status: current.status });
    const { reason } = (await request.json().catch(() => ({}))) as { reason?: string };
    const setup = current.body as GymSetup;
    const step = setup.steps.find((item) => item.key === params.step);
    if (!step?.skippable || !reason?.trim())
      return HttpResponse.json({ code: "STEP_NOT_SKIPPABLE", message: "Este paso no se puede omitir sin motivo." }, { status: 409 });
    const next = withTotals({
      ...setup,
      steps: setup.steps.map((item) => (item.key === step.key ? { ...item, status: "skipped", pending_reason: null, updated_at: new Date().toISOString() } : item)),
    });
    setupOverrides.set(`${gymScenarioName("gym-setup", gymId)}:${gymId}`, next);
    return HttpResponse.json(next);
  }),

  http.post("*/api/staff/gyms/:gymId/activate/", async ({ params }) => {
    await delay(LATENCY_MS);
    const gymId = Number(params.gymId);
    const current = currentSetup(gymId);
    if (current.status !== 200) return HttpResponse.json(current.body as object, { status: current.status });
    const setup = current.body as GymSetup;
    if (setup.state === "active") return HttpResponse.json(setup);
    if (!setup.can_activate) {
      const pending = setup.steps.filter((step) => step.required && step.status !== "complete" && step.status !== "skipped").map((step) => step.key);
      return HttpResponse.json({ ...setupIncompleto, detail: { pending_steps: pending } }, { status: 409 });
    }
    const next = withTotals({ ...setup, state: "active" });
    setupOverrides.set(`${gymScenarioName("gym-setup", gymId)}:${gymId}`, next);
    return HttpResponse.json(next);
  }),
];
