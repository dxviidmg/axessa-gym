"use client";

import { useCallback, useEffect, useState } from "react";

import type { ApiError, Brand, BrandInput } from "@/lib/api/types";
import { DEFAULT_BRAND, brandVars, checkBrand, isHex } from "@/lib/brand-colors";
import { useStaffApi } from "../../../staff-api";
import { useBrand } from "../../shell";
import { SearchField, StatusBadge } from "../../../ui";

// Colores de marca del portal (docs/16 §8). Solo el owner. El cliente elige un color principal y,
// si quiere, un acento; Axessa calcula el resto y valida el contraste. Los colores de estados no
// se personalizan.

const normalize = (value: string) => {
  const v = value.trim();
  return (v.startsWith("#") ? v : `#${v}`).toUpperCase();
};

function ColorField({ id, label, value, onChange, optional }: { id: string; label: string; value: string; onChange: (v: string) => void; optional?: boolean }) {
  const valid = isHex(value);
  return (
    <div className="grid gap-2">
      <label className="label" htmlFor={`${id}-hex`}>
        {label}
        {optional && <span className="caption"> · opcional</span>}
      </label>
      <div className="flex items-center gap-3">
        <input
          type="color"
          aria-label={`${label}: selector`}
          className="swatch"
          value={valid ? value.toLowerCase() : "#000000"}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
        />
        <input
          id={`${id}-hex`}
          className="input max-w-40 font-mono"
          value={value}
          placeholder={optional ? "Sin acento" : DEFAULT_BRAND}
          aria-invalid={value !== "" && !valid}
          aria-describedby={`${id}-help`}
          onChange={(e) => onChange(e.target.value.trim() ? normalize(e.target.value) : "")}
        />
        {optional && value && (
          <button type="button" className="quiet" onClick={() => onChange("")}>Quitar</button>
        )}
      </div>
      <p id={`${id}-help`} className="caption">{value !== "" && !valid ? "Escribe un color HEX de 6 dígitos, por ejemplo #6D28D9." : "Formato HEX, por ejemplo #6D28D9."}</p>
    </div>
  );
}

function Preview({ primary, accent, mode }: { primary: string; accent: string; mode: "light" | "dark" }) {
  return (
    <div
      className={`admin-theme-${mode} brand-preview grid gap-3`}
      style={brandVars(isHex(primary) ? primary : null, isHex(accent) ? accent : null) as React.CSSProperties}
    >
      <p className="label">{mode === "light" ? "Modo claro" : "Modo oscuro"}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="primary" tabIndex={-1}>Guardar</button>
        <button type="button" className="secondary" tabIndex={-1}>Cancelar</button>
      </div>
      <nav className="flex flex-wrap gap-1" aria-label={`Pestañas de ejemplo, ${mode === "light" ? "modo claro" : "modo oscuro"}`}>
        <span className="admin-tab" aria-current="page">Directorio <span className="tab-count">12</span></span>
        <span className="admin-tab">Estado de pagos</span>
      </nav>
      <SearchField id={`preview-search-${mode}`} label="Buscar" value="" onChange={() => {}} placeholder="Buscar socio" hideLabel />
      <div className="flex flex-wrap gap-2">
        <StatusBadge tone="success">Pagado</StatusBadge>
        <StatusBadge tone="error">Pago fallido</StatusBadge>
        <StatusBadge tone="warning">Pendiente</StatusBadge>
        <StatusBadge tone="info">Programada</StatusBadge>
        <StatusBadge tone="neutral">Sin datos</StatusBadge>
      </div>
      {isHex(accent) && <p className="text-sm font-semibold" style={{ color: "var(--a-accent)" }}>Texto destacado con tu acento</p>}
    </div>
  );
}

export default function BrandSettings() {
  const api = useStaffApi();
  const { setBrand } = useBrand();
  const [saved, setSaved] = useState<Brand | null>(null);
  const [primary, setPrimary] = useState("");
  const [accent, setAccent] = useState("");
  const [state, setState] = useState<"loading" | "error" | "ready" | "saving">("loading");
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const apply = (brand: Brand) => {
    setSaved(brand);
    setPrimary(brand.primary_color ?? "");
    setAccent(brand.accent_color ?? "");
  };

  const fetchBrand = useCallback(
    () =>
      api<Brand>("staff/brand/")
        .then(({ res, body }) => {
          if (!res.ok || !body) throw new Error();
          setSaved(body);
          setPrimary(body.primary_color ?? "");
          setAccent(body.accent_color ?? "");
          setState("ready");
        })
        .catch(() => setState("error")),
    [api],
  );
  useEffect(() => {
    fetchBrand();
  }, [fetchBrand]);
  const load = () => {
    setState("loading");
    fetchBrand();
  };

  const save = async (input: BrandInput, done: string) => {
    setState("saving");
    setMessage(null);
    try {
      const { res, body } = await api<Brand & ApiError>("staff/brand/", { method: "PUT", body: JSON.stringify(input) });
      if (!res.ok || !body) throw new Error(body?.message);
      apply(body);
      setBrand(body);
      setMessage({ tone: "success", text: done });
    } catch (e) {
      setMessage({ tone: "error", text: (e as Error).message || "No pudimos guardar los colores. Intenta de nuevo." });
    }
    setState("ready");
  };

  if (state === "loading") return <p className="muted">Cargando colores…</p>;
  if (state === "error")
    return (
      <div className="panel grid gap-3">
        <p role="alert" className="notice status-error">No pudimos cargar los colores de tu marca. El portal sigue con los colores de Axessa.</p>
        <button type="button" className="secondary w-fit" onClick={load}>Reintentar</button>
      </div>
    );

  const effective = primary || DEFAULT_BRAND;
  const valid = isHex(effective) && (accent === "" || isHex(accent));
  const dirty = (saved?.primary_color ?? "") !== primary || (saved?.accent_color ?? "") !== accent;
  const custom = Boolean(saved?.primary_color || saved?.accent_color);
  const checks = isHex(effective) ? checkBrand(effective) : [];

  return (
    <section className="panel grid gap-5" aria-labelledby="brand-colors-title">
      <div>
        <h2 id="brand-colors-title" className="text-xl font-bold">Colores del portal</h2>
        <p className="muted mt-1">
          Tu color principal se usa en botones, la pestaña activa y el menú. Los colores de pagos, errores y alertas se mantienen para que tu equipo los reconozca siempre.
        </p>
      </div>

      <form
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) save({ primary_color: primary || null, accent_color: accent || null }, "Colores guardados. Tu equipo los verá la próxima vez que abra el portal.");
        }}
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <ColorField id="brand-primary" label="Color principal" value={primary} onChange={setPrimary} />
          <ColorField id="brand-accent" label="Color de acento" value={accent} onChange={setAccent} optional />
        </div>

        {checks.length > 0 && (
          <ul className="grid gap-2" aria-label="Revisión del color">
            {checks.map((c) => (
              <li key={c.message} className={`notice status-${c.level === "ok" ? "success" : "warning"} flex flex-wrap items-center gap-3`}>
                <span>{c.message}</span>
                {c.suggestion && (
                  <button type="button" className="secondary" onClick={() => setPrimary(c.suggestion!)}>
                    Usar sugerido {c.suggestion}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="grid gap-4 md:grid-cols-2" aria-label="Vista previa">
          <Preview primary={effective} accent={accent} mode="light" />
          <Preview primary={effective} accent={accent} mode="dark" />
        </div>

        {message && (
          <p role={message.tone === "error" ? "alert" : "status"} className={`notice status-${message.tone}`}>{message.text}</p>
        )}

        <div className="flex flex-wrap gap-3">
          <button className="primary" disabled={!valid || !dirty || state === "saving"}>
            {state === "saving" ? "Guardando…" : "Guardar cambios"}
          </button>
          <button type="button" className="secondary" disabled={!dirty || state === "saving"} onClick={() => saved && apply(saved)}>
            Cancelar
          </button>
          {custom && (
            <button
              type="button"
              className="quiet ml-auto"
              disabled={state === "saving"}
              onClick={() => save({ primary_color: null, accent_color: null }, "Volviste a los colores de Axessa.")}
            >
              Restablecer colores predeterminados
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
