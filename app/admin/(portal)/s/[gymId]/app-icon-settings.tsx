"use client";

import { useEffect, useRef, useState } from "react";

import type { ApiError, AppIcon } from "@/lib/api/types";
import { useStaffApi } from "../../../staff-api";

// Ícono de la app instalada de esta sucursal (staff/gyms/{id}/app-icon/). Solo el owner lo cambia.
// Cuando un socio instala la app desde la página de la sucursal, ve este ícono y el nombre de la sucursal.

const MAX_BYTES = 1024 * 1024;

// La liga de la sucursal en la app de socios: mismo dominio con `app.` en lugar de `admin.`.
const memberAppUrl = (gymId: number) => {
  if (typeof window === "undefined") return null;
  const { protocol, host } = window.location;
  return host.startsWith("admin.") ? `${protocol}//app.${host.slice(6)}/gimnasios/${gymId}` : null;
};

// Lado del PNG elegido, para avisar antes de subirlo.
const readSide = (file: File) =>
  new Promise<{ width: number; height: number } | null>((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { resolve({ width: img.naturalWidth, height: img.naturalHeight }); URL.revokeObjectURL(url); };
    img.onerror = () => { resolve(null); URL.revokeObjectURL(url); };
    img.src = url;
  });

export default function AppIconSettings({ gymId, canEdit }: { gymId: number; canEdit: boolean }) {
  const api = useStaffApi();
  const input = useRef<HTMLInputElement>(null);
  const [icon, setIcon] = useState<AppIcon | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [appUrl] = useState(() => memberAppUrl(gymId));

  useEffect(() => {
    let current = true;
    api<AppIcon>(`staff/gyms/${gymId}/app-icon/`)
      .then(({ res, body }) => {
        if (!current) return;
        if (res.ok && body) setIcon(body);
        else setLoadError(true);
      })
      .catch(() => current && setLoadError(true));
    return () => {
      current = false;
    };
  }, [api, gymId]);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const upload = async (file: File) => {
    setMessage(null);
    const done = () => { if (input.current) input.current.value = ""; };
    if (file.type !== "image/png") { done(); return setMessage({ tone: "error", text: "Usa una imagen PNG." }); }
    if (file.size > MAX_BYTES) { done(); return setMessage({ tone: "error", text: "El ícono pesa más de 1 MB." }); }
    const side = await readSide(file);
    if (side && side.width !== side.height) {
      done();
      return setMessage({ tone: "error", text: `El ícono debe ser cuadrado; este mide ${side.width} × ${side.height} px.` });
    }
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const { res, body } = await api<AppIcon & ApiError>(`staff/gyms/${gymId}/app-icon/`, { method: "PUT", body: form });
      if (!res.ok || !body) {
        const fields = Object.values((body?.detail as { fields?: Record<string, string[]> } | null | undefined)?.fields ?? {}).flat();
        return setMessage({ tone: "error", text: fields[0] ?? body?.message ?? "No pudimos guardar el ícono." });
      }
      setPreview(URL.createObjectURL(file));
      setIcon(body);
      setMessage({ tone: "success", text: "Ícono guardado. Los socios que ya instalaron la app deben reinstalarla para verlo." });
    } catch {
      setMessage({ tone: "error", text: "No pudimos guardar el ícono. Revisa tu conexión." });
    } finally {
      setBusy(false);
      done();
    }
  };

  const remove = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const { res, body } = await api<AppIcon & ApiError>(`staff/gyms/${gymId}/app-icon/`, { method: "DELETE" });
      if (!res.ok || !body) return setMessage({ tone: "error", text: body?.message ?? "No pudimos quitar el ícono." });
      setPreview(null);
      setIcon(body);
      setMessage({ tone: "success", text: "Ícono quitado. La app usará el ícono de Axessa." });
    } catch {
      setMessage({ tone: "error", text: "No pudimos quitar el ícono. Revisa tu conexión." });
    } finally {
      setBusy(false);
    }
  };

  const shown = preview ?? icon?.icon_url ?? null;
  return (
    <section className="panel grid gap-4" aria-labelledby="app-icon-title">
      <div>
        <h2 id="app-icon-title" className="text-xl font-bold">Ícono de la app</h2>
        <p className="muted mt-1">
          Es el ícono que ven tus socios al instalar la app en su teléfono desde la página de esta sucursal. PNG cuadrado,
          recomendado 512 × 512 px, de hasta 1 MB. Deja un margen alrededor del dibujo: algunos teléfonos recortan las esquinas.
        </p>
      </div>
      {!icon && !loadError && <p role="status" className="caption">Consultando…</p>}
      {loadError && <p role="alert" className="notice status-error">No pudimos consultar el ícono. Recarga la página para intentarlo de nuevo.</p>}
      {icon && (
        <>
          <div className="flex items-center gap-4">
            {shown ? (
              // eslint-disable-next-line @next/next/no-img-element -- vista previa local o ícono público de otro origen
              <img src={shown} alt={`Ícono de la app de ${icon.app_name}`} width={72} height={72} className="size-[72px] rounded-2xl border border-neutral-700 object-cover" />
            ) : (
              <div className="grid size-[72px] place-items-center rounded-2xl border border-dashed border-neutral-500 text-xs text-neutral-400">Sin ícono</div>
            )}
            <div className="grid gap-1">
              <p className="font-semibold">{icon.app_name}</p>
              <p className="caption">{icon.has_icon ? "Así aparece en la pantalla de inicio del teléfono." : "Mientras no subas uno, la app usa el ícono de Axessa."}</p>
            </div>
          </div>
          {appUrl && (
            <p className="caption">
              Para instalarla, el socio abre <a className="underline" href={appUrl} target="_blank" rel="noreferrer">{appUrl}</a> en Chrome y elige
              «Instalar app» o «Agregar a la pantalla principal».
            </p>
          )}
          {message && <p role={message.tone === "error" ? "alert" : "status"} className={`notice status-${message.tone}`}>{message.text}</p>}
          {canEdit ? (
            <div className="flex flex-wrap gap-3">
              <input ref={input} id="app-icon-file" type="file" accept="image/png" className="sr-only" disabled={busy}
                onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])} />
              <label htmlFor="app-icon-file" className={`secondary ${busy ? "pointer-events-none opacity-60" : "cursor-pointer"}`}>
                {busy ? "Guardando…" : icon.has_icon ? "Reemplazar ícono" : "Subir ícono"}
              </label>
              {icon.has_icon && <button type="button" className="quiet" disabled={busy} onClick={remove}>Quitar ícono</button>}
            </div>
          ) : (
            <p className="caption">Solo el propietario puede cambiar el ícono.</p>
          )}
        </>
      )}
    </section>
  );
}
