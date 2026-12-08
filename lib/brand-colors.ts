// Color de marca del portal (docs/16 §4 y §8). El cliente elige un color principal y, si quiere,
// un acento. Axessa deriva las variantes (texto encima, fondo suave, hover y modo oscuro) y valida
// el contraste. Los colores semánticos (éxito, error, atención, información, neutral) y la escala
// neutral no se personalizan.

export const DEFAULT_BRAND = "#0F172A"; // Axessa: casi negro.
const LIGHT_CARD = "#FFFFFF";
const DARK_CARD = "#1A1A1A";
const WHITE = "#FFFFFF";
const INK = "#0F172A";

export const HEX = /^#[0-9a-fA-F]{6}$/;
export const isHex = (value: string | null | undefined): value is string => Boolean(value && HEX.test(value));

type RGB = [number, number, number];
const toRgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const toHex = ([r, g, b]: RGB) => `#${[r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`.toUpperCase();

function luminance(hex: string) {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Contraste WCAG entre dos colores (1 a 21).
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

// Mezcla `hex` con `toward` en la proporción `amount` (0 a 1).
export function mix(hex: string, toward: string, amount: number) {
  const a = toRgb(hex);
  const b = toRgb(toward);
  return toHex([0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * amount) as RGB);
}

// Texto sobre el color: blanco o tinta, el que se lea mejor. Siempre ≥ 4.5:1.
export const inkOn = (hex: string) => (contrast(hex, WHITE) >= contrast(hex, INK) ? WHITE : INK);

// Ajusta el color hacia negro o blanco hasta distinguirse del fondo (≥ 3:1, componentes y bordes).
export function legibleOn(hex: string, background: string, min = 3) {
  if (contrast(hex, background) >= min) return hex;
  const toward = luminance(background) > 0.5 ? "#000000" : "#FFFFFF";
  for (let step = 1; step <= 20; step++) {
    const candidate = mix(hex, toward, step * 0.05);
    if (contrast(candidate, background) >= min) return candidate;
  }
  return toward === "#000000" ? INK : WHITE;
}

function hue(hex: string) {
  const [r, g, b] = toRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (!d) return { h: 0, s: 0 };
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const l = (max + min) / 2;
  return { h: (h * 60 + 360) % 360, s: d / (1 - Math.abs(2 * l - 1)) };
}

export type BrandCheck = { level: "ok" | "warning"; message: string; suggestion?: string };

// Revisión para la pantalla de Marca: no cambia el color elegido; sugiere una variante si hace falta.
export function checkBrand(hex: string): BrandCheck[] {
  const out: BrandCheck[] = [];
  const onLight = contrast(hex, LIGHT_CARD);
  if (onLight < 3)
    out.push({
      level: "warning",
      message: `En modo claro casi no se distingue del fondo blanco (contraste ${onLight.toFixed(1)}:1; se necesita 3:1). Los botones y la pestaña activa se verían borrosos.`,
      suggestion: legibleOn(hex, LIGHT_CARD),
    });
  if (contrast(hex, DARK_CARD) < 3)
    out.push({ level: "ok", message: "En modo oscuro usaremos automáticamente una variante más clara para que se distinga." });
  const { h, s } = hue(hex);
  if (s > 0.35 && (h < 15 || h > 345)) out.push({ level: "warning", message: "Se parece al rojo de error. Los errores seguirán mostrando texto e icono para no confundirse con tu marca." });
  if (s > 0.35 && h > 95 && h < 160) out.push({ level: "warning", message: "Se parece al verde de éxito. Los estados seguirán mostrando texto e icono para distinguirse." });
  if (!out.some((c) => c.level === "warning")) out.push({ level: "ok", message: `Se lee bien: el texto de los botones irá en ${inkOn(hex) === WHITE ? "blanco" : "tinta oscura"}.` });
  return out;
}

export type BrandVars = Record<string, string>;

// Variables CSS del tema de marca para los modos claro y oscuro (las usa globals.css).
export function brandVars(primary: string | null | undefined, accent?: string | null): BrandVars {
  const base = isHex(primary) ? primary.toUpperCase() : DEFAULT_BRAND;
  // En claro se usa el color elegido tal cual; si casi no se distingue del fondo, solo su borde se
  // oscurece (y la pantalla de Marca lo advierte). En oscuro Axessa deriva una variante legible.
  const light = base;
  const dark = isHex(primary) ? legibleOn(base, DARK_CARD) : "#F0F0F0";
  const vars: BrandVars = {
    "--a-brand-l": light,
    "--a-brand-edge-l": legibleOn(light, LIGHT_CARD),
    "--a-brand-edge-d": dark,
    "--a-brand-ink-l": inkOn(light),
    "--a-brand-soft-l": mix(light, LIGHT_CARD, 0.9),
    "--a-brand-hover-l": mix(light, inkOn(light) === WHITE ? "#000000" : "#FFFFFF", 0.12),
    "--a-brand-d": dark,
    "--a-brand-ink-d": inkOn(dark),
    "--a-brand-soft-d": mix(dark, DARK_CARD, 0.82),
    "--a-brand-hover-d": mix(dark, inkOn(dark) === WHITE ? "#000000" : "#FFFFFF", 0.12),
  };
  if (isHex(accent)) {
    vars["--a-accent-l"] = legibleOn(accent.toUpperCase(), LIGHT_CARD);
    vars["--a-accent-d"] = legibleOn(accent.toUpperCase(), DARK_CARD);
  }
  return vars;
}
