import { http, HttpResponse, delay } from "msw";
import type { ClassSettings, ClassSettingsInput } from "../lib/api/types";
import { isConfigured, validateSettings } from "../lib/class-settings";
import { activeScenario, gymScenario, gymScenarioName, scenarioFor } from "./scenarios";

// Tiempos de reserva de clases por sucursal (D-64). Escenario de UI: el servidor valida de nuevo
// y es quien decide permisos.
export const CLASS_SETTINGS_PREFIX = "mock:class-settings:";
const key = (gymId: number) => `${CLASS_SETTINGS_PREFIX}${activeScenario("me")}:${gymScenarioName("class-settings", gymId)}:${gymId}`;

function read(gymId: number): ClassSettings {
  try {
    const saved = localStorage.getItem(key(gymId));
    if (saved) return JSON.parse(saved);
  } catch {}
  return structuredClone(gymScenario("class-settings", gymId).body) as ClassSettings;
}

const role = () => (scenarioFor("me").body as { staff?: { role: string; gyms: { id: number }[] } }).staff;
const canRead = (gymId: number) => ["owner", "superadmin"].includes(role()?.role ?? "") || Boolean(role()?.gyms.some((g) => g.id === gymId));
const scenarioError = () => {
  const s = scenarioFor("class-settings");
  return s.status === 200 ? null : HttpResponse.json(s.body as object, { status: s.status });
};
const forbidden = (message: string) => HttpResponse.json({ code: "FORBIDDEN", message, detail: null }, { status: 403 });

export const classHandlers = [
  http.get("*/api/staff/gyms/:gymId/class-settings/", async ({ params }) => {
    await delay(150);
    const gymId = Number(params.gymId);
    return scenarioError() ?? (canRead(gymId) ? HttpResponse.json(read(gymId)) : forbidden("No tienes permiso."));
  }),
  http.put("*/api/staff/gyms/:gymId/class-settings/", async ({ params, request }) => {
    await delay(200);
    const gymId = Number(params.gymId);
    const failed = scenarioError();
    if (failed) return failed;
    if (role()?.role !== "owner") return forbidden("Solo el propietario configura los tiempos de reserva.");
    const input = (await request.json().catch(() => ({}))) as ClassSettingsInput;
    const errors = validateSettings(input, isConfigured(read(gymId)));
    if (Object.keys(errors).length)
      return HttpResponse.json({ code: "VALIDATION_ERROR", message: "Revisa los tiempos.", detail: { fields: errors } }, { status: 400 });
    const next: ClassSettings = { open_before: input.open_before, close_before: input.close_before, cancel_before: input.cancel_before, updated_at: new Date().toISOString() };
    try {
      localStorage.setItem(key(gymId), JSON.stringify(next));
    } catch {}
    return HttpResponse.json(next);
  }),
];
