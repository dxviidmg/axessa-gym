import { delay, http, HttpResponse } from "msw";
import type { GymDetails, GymUpdate, Me } from "../lib/api/types";
import catalogo from "./fixtures/staff-gyms/catalogo.json";
import base from "./fixtures/gym-details/abierta-24h.json";
import { activeScenario, scenarioFor } from "./scenarios";

// Datos generales y horario de la sucursal (BE-104). Se guardan en este navegador por sucursal.
const key = (gymId: number) => `mock:gym-details:${activeScenario("me")}:${gymId}`;
const role = () => (scenarioFor("me").body as Partial<Me>).staff?.role;

const read = (gymId: number): GymDetails => {
  try {
    const saved = localStorage.getItem(key(gymId));
    if (saved) return JSON.parse(saved);
  } catch {}
  const name = (catalogo as { id: number; name: string }[]).find((g) => g.id === gymId)?.name ?? (base as GymDetails).name;
  return { ...(structuredClone(base) as GymDetails), id: gymId, name };
};

const invalid = (fields: Record<string, string[]>) =>
  HttpResponse.json({ code: "VALIDATION_ERROR", message: "Revisa los datos capturados.", detail: { fields } }, { status: 400 });

export const gymDetailsHandlers = [
  http.get("*/api/staff/gyms/:gymId/", async ({ params }) => {
    await delay(120);
    if (!role()) return HttpResponse.json({ code: "FORBIDDEN", message: "No tienes permiso.", detail: null }, { status: 403 });
    return HttpResponse.json(read(Number(params.gymId)));
  }),
  http.patch("*/api/staff/gyms/:gymId/", async ({ params, request }) => {
    await delay(200);
    if (role() !== "owner")
      return HttpResponse.json({ code: "FORBIDDEN", message: "Solo el propietario puede editar los datos de la sucursal.", detail: null }, { status: 403 });
    const input = (await request.json().catch(() => ({}))) as GymUpdate & { timezone?: string };
    if ("timezone" in input) return invalid({ timezone: ["La zona horaria no se cambia después de crear la sucursal."] });
    const fields: Record<string, string[]> = {};
    if (input.phone !== undefined && !/^\d{10}$/.test(input.phone)) fields.phone = ["Usa 10 dígitos."];
    if (input.address && !/^\d{5}$/.test(input.address.postal_code)) fields["address.postal_code"] = ["Usa 5 dígitos."];
    if (Object.keys(fields).length) return invalid(fields);
    const gymId = Number(params.gymId);
    const next: GymDetails = {
      ...read(gymId),
      ...(input.name !== undefined && { name: input.name }),
      ...(input.phone !== undefined && { phone: input.phone }),
      ...(input.address && { address: input.address }),
      ...(input.schedule && { schedule: input.schedule }),
    };
    try {
      localStorage.setItem(key(gymId), JSON.stringify(next));
    } catch {}
    return HttpResponse.json(next);
  }),
];
