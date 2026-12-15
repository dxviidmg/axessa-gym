"use client";

import { useEffect, useRef, useState } from "react";

import type { ApiError } from "@/lib/api/types";
import { useStaffApi } from "../../../staff-api";
import { useBrand } from "../../shell";

// Logo de la cadena (solo el owner lo cambia). Lo ven los socios en la app y el equipo en el portal.
type LogoState = { has_logo: boolean; logo_url: string | null };

const ACCEPT = "image/png,image/jpeg,image/webp";
const MAX_BYTES = 1024 * 1024;

export default function LogoSettings() {
  const api = useStaffApi();
  const { setLogoUrl } = useBrand();
  const input = useRef<HTMLInputElement>(null);
  const [logo, setLogo] = useState<LogoState | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    let current = true;
    api<LogoState>("staff/brand/logo/")
      .then(({ res, body }) => {
        if (!current) return;
        if (res.ok && body) setLogo(body);
        else setLoadError(true);
      })
      .catch(() => current && setLoadError(true));
    return () => {
      current = false;
    };
  }, [api]);

  // La vista previa local se libera al cambiarla o al salir.
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const apply = (next: LogoState) => {
    setLogo(next);
    setLogoUrl(next.logo_url);
  };

  const upload = async (file: File) => {
    setMessage(null);
    if (file.size > MAX_BYTES) return setMessage({ tone: "error", text: "El logo pesa más de 1 MB. Reduce su tamaño e inténtalo de nuevo." });
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const { res, body } = await api<LogoState & ApiError>("staff/brand/logo/", { method: "PUT", body: form });
      if (!res.ok || !body) {
        const fields = Object.values((body?.detail as { fields?: Record<string, string[]> } | null | undefined)?.fields ?? {}).flat();
        return setMessage({ tone: "error", text: [body?.message ?? "No pudimos guardar el logo.", ...fields].join(" ") });
      }
      setPreview(URL.createObjectURL(file));
      apply(body);
      setMessage({ tone: "success", text: "Logo guardado." });
    } catch {
      setMessage({ tone: "error", text: "No pudimos guardar el logo. Revisa tu conexión." });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const remove = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const { res, body } = await api<LogoState & ApiError>("staff/brand/logo/", { method: "DELETE" });
      if (!res.ok || !body) return setMessage({ tone: "error", text: body?.message ?? "No pudimos quitar el logo." });
      setPreview(null);
      apply(body);
      setMessage({ tone: "success", text: "Logo quitado." });
    } catch {
      setMessage({ tone: "error", text: "No pudimos quitar el logo. Revisa tu conexión." });
    } finally {
      setBusy(false);
    }
  };

  const shown = preview ?? logo?.logo_url ?? null;
  return (
    <section className="panel grid gap-4" aria-labelledby="brand-logo-title">
      <div>
        <h2 id="brand-logo-title" className="text-xl font-bold">Logo de la cadena</h2>
        <p className="muted mt-1">Lo ven tus socios en la app y tu equipo en el encabezado del portal. PNG, JPG o WEBP de hasta 1 MB.</p>
      </div>
      {!logo && !loadError && <p role="status" className="caption">Consultando…</p>}
      {loadError && <p role="alert" className="notice status-error">No pudimos consultar el logo. Recarga la página para intentarlo de nuevo.</p>}
      {logo && (
        <>
          <div className="flex min-h-24 items-center gap-4 rounded-lg border border-neutral-700 p-4">
            {shown ? (
              // eslint-disable-next-line @next/next/no-img-element -- vista previa local o logo público de otro origen
              <img src={shown} alt="Logo actual de la cadena" className="max-h-16 max-w-48 object-contain" />
            ) : (
              <p className="caption">{logo.has_logo ? "Logo cargado. Se mostrará en cuanto la cadena tenga dominio o identificador." : "Aún no subes un logo."}</p>
            )}
          </div>
          {logo.has_logo && !logo.logo_url && (
            <p className="caption">Para publicar el logo, Axessa debe asignar a tu cadena un dominio o un identificador.</p>
          )}
          {message && <p role={message.tone === "error" ? "alert" : "status"} className={`notice status-${message.tone}`}>{message.text}</p>}
          <div className="flex flex-wrap gap-3">
            <input ref={input} id="brand-logo-file" type="file" accept={ACCEPT} className="sr-only" disabled={busy} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
            <label htmlFor="brand-logo-file" className={`secondary ${busy ? "pointer-events-none opacity-60" : "cursor-pointer"}`}>
              {busy ? "Guardando…" : logo.has_logo ? "Reemplazar logo" : "Subir logo"}
            </label>
            {logo.has_logo && (
              <button type="button" className="quiet" disabled={busy} onClick={remove}>
                Quitar logo
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
