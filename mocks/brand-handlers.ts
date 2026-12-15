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

// Logo: solo si hay logo o no. El mock no sirve la imagen (logo_url null).
const logoKey = () => `mock:brand-logo:${activeScenario("me")}`;
const logoState = (has: boolean) => ({ has_logo: has, logo_url: null, updated_at: has ? new Date().toISOString() : null });
const hasLogo = () => {
  try {
    return localStorage.getItem(logoKey()) === "1";
  } catch {
    return false;
  }
};
const setLogo = (has: boolean) => {
  try {
    if (has) localStorage.setItem(logoKey(), "1");
    else localStorage.removeItem(logoKey());
  } catch {}
};
const ownerOnly = () => HttpResponse.json({ code: "FORBIDDEN", message: "Solo el propietario cambia el logo.", detail: null }, { status: 403 });

export const brandHandlers = [
  http.get("*/api/staff/brand/logo/", async () => {
    await delay(100);
    return role() ? HttpResponse.json(logoState(hasLogo())) : HttpResponse.json({ code: "FORBIDDEN", message: "No tienes permiso.", detail: null }, { status: 403 });
  }),
  http.put("*/api/staff/brand/logo/", async ({ request }) => {
    await delay(200);
    if (role() !== "owner") return ownerOnly();
    const file = (await request.formData().catch(() => null))?.get("file");
    if (!(file instanceof File)) return HttpResponse.json({ code: "VALIDATION_ERROR", message: "Revisa los datos capturados.", detail: { fields: { file: ["Falta el archivo."] } } }, { status: 400 });
    if (file.size > 1024 * 1024) return HttpResponse.json({ code: "VALIDATION_ERROR", message: "Revisa los datos capturados.", detail: { fields: { file: ["El logo pesa demasiado (máximo 1 MB)."] } } }, { status: 400 });
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) return HttpResponse.json({ code: "VALIDATION_ERROR", message: "Revisa los datos capturados.", detail: { fields: { file: ["Formato no permitido. Usa PNG, JPG o WEBP."] } } }, { status: 400 });
    setLogo(true);
    return HttpResponse.json(logoState(true));
  }),
  http.delete("*/api/staff/brand/logo/", async () => {
    await delay(150);
    if (role() !== "owner") return ownerOnly();
    setLogo(false);
    return HttpResponse.json(logoState(false));
  }),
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
