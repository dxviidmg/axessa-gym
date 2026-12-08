import { delay, http, HttpResponse } from "msw";
import type { Brand, BrandInput, Me } from "../lib/api/types";
import { isHex } from "../lib/brand-colors";
import { activeScenario, scenarioFor } from "./scenarios";

// Colores de marca de la organización (docs/16). Se guardan en este navegador por escenario.
const key = () => `mock:brand:${activeScenario("me")}:${activeScenario("brand")}`;
const read = (): Brand => {
  try {
    const saved = localStorage.getItem(key());
    if (saved) return JSON.parse(saved);
  } catch {}
  return structuredClone(scenarioFor("brand").body) as Brand;
};
const scenarioError = () => {
  const s = scenarioFor("brand");
  return s.status === 200 ? null : HttpResponse.json(s.body as object, { status: s.status });
};
const role = () => (scenarioFor("me").body as Partial<Me>).staff?.role;

export const brandHandlers = [
  http.get("*/api/staff/brand/", async () => {
    await delay(120);
    return scenarioError() ?? (role() ? HttpResponse.json(read()) : HttpResponse.json({ code: "FORBIDDEN", message: "No tienes permiso.", detail: null }, { status: 403 }));
  }),
  http.put("*/api/staff/brand/", async ({ request }) => {
    await delay(200);
    const failed = scenarioError();
    if (failed) return failed;
    if (role() !== "owner") return HttpResponse.json({ code: "FORBIDDEN", message: "Solo el propietario cambia los colores de marca.", detail: null }, { status: 403 });
    const input = (await request.json().catch(() => ({}))) as BrandInput;
    const fields: Record<string, string> = {};
    if (input.primary_color !== null && !isHex(input.primary_color)) fields.primary_color = "Usa un color HEX como #6D28D9.";
    if (input.accent_color !== null && !isHex(input.accent_color)) fields.accent_color = "Usa un color HEX como #F59E0B.";
    if (Object.keys(fields).length) return HttpResponse.json({ code: "VALIDATION_ERROR", message: "Revisa los colores.", detail: { fields } }, { status: 400 });
    const next: Brand = { primary_color: input.primary_color?.toUpperCase() ?? null, accent_color: input.accent_color?.toUpperCase() ?? null, updated_at: new Date().toISOString() };
    try {
      localStorage.setItem(key(), JSON.stringify(next));
    } catch {}
    return HttpResponse.json(next);
  }),
];
