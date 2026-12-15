"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Plus } from "lucide-react";

import type { components } from "@/lib/api/schema";
import type { ApiError, StaffGym } from "@/lib/api/types";
import { StatusBadge } from "../../../ui";
import { useStaffApi } from "../../../staff-api";

// Consola del superadmin con datos reales: organizaciones (platform/tenants) y dispositivos (platform/devices).
type Tenant = components["schemas"]["PlatformTenant"];
type Device = components["schemas"]["PlatformDevice"];

const OWNER_STATUS: Record<string, string> = { invited: "invitado", active: "activo", cancelled: "invitación cancelada" };

// Mensaje del servidor con los campos que fallaron.
const failure = (body: ApiError | null, fallback: string) =>
  [body?.message ?? fallback, ...Object.values((body?.detail as { fields?: Record<string, string[]> } | null | undefined)?.fields ?? {}).flat()].join(" ");

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" }) : "Nunca");

function useList<T>(path: string) {
  const api = useStaffApi();
  const [state, setState] = useState<{ rows: T[] | null; error: string }>({ rows: null, error: "" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    api<T[] & ApiError>(path)
      .then(({ res, body }) => {
        if (!current) return;
        if (res.ok && Array.isArray(body)) setState({ rows: body, error: "" });
        else setState({ rows: null, error: (body as ApiError | null)?.message ?? "No pudimos consultar los datos." });
      })
      .catch(() => current && setState({ rows: null, error: "No pudimos consultar los datos. Revisa tu conexión." }));
    return () => {
      current = false;
    };
  }, [api, path, attempt]);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, reload };
}

export default function PlatformConsole({ moduleId }: { moduleId: "organizaciones" | "dispositivos" }) {
  return moduleId === "organizaciones" ? <Organizations /> : <Devices />;
}

function Organizations() {
  const api = useStaffApi();
  const { rows, error, reload } = useList<Tenant>("platform/tenants/");
  const [mode, setMode] = useState<"list" | "create" | { edit: Tenant }>("list");
  const [message, setMessage] = useState("");
  const done = (text: string) => {
    setMode("list");
    setMessage(text);
    reload();
  };
  return (
    <div className="grid max-w-6xl gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Plataforma · Axessa</p>
          <h1 className="title mb-3">Organizaciones</h1>
          <p className="muted max-w-2xl">Cadenas, su propietario, el límite de sucursales contratado y el estado del servicio.</p>
        </div>
        {mode === "list" && (
          <button className="primary self-start" onClick={() => { setMessage(""); setMode("create"); }}>
            <Plus size={18} aria-hidden />Crear organización
          </button>
        )}
      </header>
      {message && <p role="status" className="notice">{message}</p>}
      {error && (
        <div role="alert" className="notice">{error}<button className="quiet ml-3" onClick={reload}>Reintentar</button></div>
      )}
      {mode === "create" && <CreateTenant api={api} onCancel={() => setMode("list")} onDone={() => done("Organización creada. Se envió la invitación al propietario.")} />}
      {typeof mode === "object" && <EditTenant api={api} tenant={mode.edit} onCancel={() => setMode("list")} onDone={() => done("Cambios guardados.")} />}
      {mode === "list" && rows === null && !error && <p role="status" className="caption">Consultando…</p>}
      {mode === "list" && rows && (rows.length === 0 ? (
        <div className="panel py-10 text-center"><p className="font-semibold">Aún no hay organizaciones.</p></div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-neutral-700">
          <table className="w-full text-left text-sm">
            <thead className="bg-neutral-900"><tr><th className="p-4">Organización</th><th className="p-4">Propietario</th><th className="p-4">Sucursales</th><th className="p-4">Servicio</th><th className="p-4">Acciones</th></tr></thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id} className="border-t border-neutral-700">
                  <td className="p-4 font-semibold">{t.name}{(t.slug || t.domain) && <span className="caption block font-normal">{t.domain ?? t.slug}</span>}</td>
                  <td className="p-4 text-neutral-400">{t.owners.length ? t.owners.map((o) => <span key={o.email} className="block">{o.email} · {OWNER_STATUS[o.status] ?? o.status}</span>) : "Sin propietario"}</td>
                  <td className="p-4 text-neutral-400">{t.gyms} de {t.gym_limit ?? "sin límite"}{!t.stripe_configured && <span className="caption block">Sin Stripe</span>}</td>
                  <td className="p-4"><StatusBadge tone={t.is_active ? "success" : "error"}>{t.is_active ? "Activo" : "Suspendido"}</StatusBadge></td>
                  <td className="p-4"><button className="quiet" onClick={() => { setMessage(""); setMode({ edit: t }); }}>Editar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}

type Api = ReturnType<typeof useStaffApi>;

function CreateTenant({ api, onCancel, onDone }: { api: Api; onCancel: () => void; onDone: () => void }) {
  // La llave de idempotencia nace con el formulario: reintentar el envío no crea dos organizaciones.
  const [key] = useState(() => crypto.randomUUID());
  const [form, setForm] = useState({ name: "", owner_email: "", gym_limit: "1" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { res, body } = await api<ApiError>("platform/tenants/", {
        method: "POST",
        headers: { "Idempotency-Key": key },
        body: JSON.stringify({ name: form.name.trim(), owner_email: form.owner_email.trim(), ...(form.gym_limit ? { gym_limit: Number(form.gym_limit) } : {}) }),
      });
      if (!res.ok) return setError(failure(body, "No pudimos crear la organización."));
      onDone();
    } catch {
      setError("No pudimos crear la organización. Revisa tu conexión.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="panel grid gap-5" onSubmit={submit}>
      <h2 className="font-display text-2xl">Crear organización</h2>
      <div className="grid gap-5 md:grid-cols-2">
        <label className="label">Nombre de la cadena *<input required maxLength={200} className="input mt-2" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="label">Correo del propietario *<input required type="email" className="input mt-2" value={form.owner_email} onChange={(e) => setForm({ ...form, owner_email: e.target.value })} /><span className="caption mt-2 block font-normal">Recibe la invitación por correo.</span></label>
        <label className="label">Límite de sucursales<input type="number" min={1} max={500} className="input mt-2" value={form.gym_limit} onChange={(e) => setForm({ ...form, gym_limit: e.target.value })} /><span className="caption mt-2 block font-normal">Vacío: usa 1.</span></label>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="flex gap-3"><button className="primary" disabled={busy}>{busy ? "Creando…" : "Crear organización"}</button><button type="button" className="secondary" onClick={onCancel}>Cancelar</button></div>
    </form>
  );
}

function EditTenant({ api, tenant, onCancel, onDone }: { api: Api; tenant: Tenant; onCancel: () => void; onDone: () => void }) {
  const [form, setForm] = useState({
    name: tenant.name, gym_limit: tenant.gym_limit === null ? "" : String(tenant.gym_limit), is_active: tenant.is_active ? "Activo" : "Suspendido",
    slug: tenant.slug ?? "", domain: tenant.domain ?? "", reason: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    // Solo se envía lo que cambió; el motivo es obligatorio y queda en la auditoría.
    const changes: Record<string, unknown> = {};
    if (form.name.trim() !== tenant.name) changes.name = form.name.trim();
    const limit = form.gym_limit === "" ? null : Number(form.gym_limit);
    if (limit !== tenant.gym_limit) changes.gym_limit = limit;
    if ((form.is_active === "Activo") !== tenant.is_active) changes.is_active = form.is_active === "Activo";
    if ((form.slug.trim() || null) !== tenant.slug) changes.slug = form.slug.trim() || null;
    if ((form.domain.trim() || null) !== tenant.domain) changes.domain = form.domain.trim() || null;
    if (!Object.keys(changes).length) return setError("No hay cambios que guardar.");
    setBusy(true);
    setError("");
    try {
      const { res, body } = await api<ApiError>(`platform/tenants/${tenant.id}/`, { method: "PUT", body: JSON.stringify({ ...changes, reason: form.reason.trim() }) });
      if (!res.ok) return setError(failure(body, "No pudimos guardar los cambios."));
      onDone();
    } catch {
      setError("No pudimos guardar los cambios. Revisa tu conexión.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="panel grid gap-5" onSubmit={submit}>
      <h2 className="font-display text-2xl">Editar · {tenant.name}</h2>
      <div className="grid gap-5 md:grid-cols-2">
        <label className="label">Nombre *<input required maxLength={200} className="input mt-2" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="label">Límite de sucursales<input type="number" min={1} max={500} className="input mt-2" value={form.gym_limit} onChange={(e) => setForm({ ...form, gym_limit: e.target.value })} /><span className="caption mt-2 block font-normal">Vacío: sin límite. Ahora tiene {tenant.gyms}.</span></label>
        <label className="label">Estado del servicio<select className="input mt-2" value={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.value })}><option>Activo</option><option>Suspendido</option></select></label>
        <label className="label">Identificador (slug)<input className="input mt-2" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} /><span className="caption mt-2 block font-normal">Minúsculas, números y guiones. Vacío lo quita.</span></label>
        <label className="label">Dominio<input className="input mt-2" value={form.domain} onChange={(e) => setForm({ ...form, domain: e.target.value })} /><span className="caption mt-2 block font-normal">Pinta la marca de la cadena en el login. Vacío lo quita.</span></label>
        <label className="label md:col-span-2">Motivo del cambio *<textarea required className="input mt-2 min-h-24" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></label>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="flex gap-3"><button className="primary" disabled={busy}>{busy ? "Guardando…" : "Guardar"}</button><button type="button" className="secondary" onClick={onCancel}>Cancelar</button></div>
    </form>
  );
}

function Devices() {
  const api = useStaffApi();
  const { rows, error, reload } = useList<Device>("platform/devices/");
  const gyms = useList<StaffGym>("staff/gyms/");
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");
  const [secret, setSecret] = useState<{ name: string; key: string } | null>(null);
  const [confirming, setConfirming] = useState<{ id: number; action: "revoke" | "rotate-key" } | null>(null);
  const [busy, setBusy] = useState(false);

  const act = async (device: Device, action: "revoke" | "rotate-key") => {
    setBusy(true);
    setConfirming(null);
    setProblem("");
    try {
      const { res, body } = await api<Device & ApiError>(`platform/devices/${device.id}/${action}/`, { method: "POST" });
      if (!res.ok) return setProblem(failure(body, "No pudimos completar la acción."));
      if (action === "rotate-key" && body?.api_key) setSecret({ name: device.name, key: body.api_key });
      else setMessage(`${device.name} quedó revocado. Su lector ya no puede validar accesos.`);
      reload();
    } catch {
      setProblem("No pudimos completar la acción. Revisa tu conexión.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid max-w-6xl gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Plataforma · Axessa</p>
          <h1 className="title mb-3">Gateways y dispositivos</h1>
          <p className="muted max-w-2xl">Lectores y gateways vinculados a una sucursal. Cada uno tiene su propia llave; solo se muestra al crearlo o rotarla.</p>
        </div>
        {!creating && <button className="primary self-start" onClick={() => { setMessage(""); setSecret(null); setCreating(true); }}><Plus size={18} aria-hidden />Registrar dispositivo</button>}
      </header>
      {message && <p role="status" className="notice">{message}</p>}
      {problem && <p role="alert" className="error">{problem}</p>}
      {secret && <KeyNotice name={secret.name} apiKey={secret.key} onClose={() => setSecret(null)} />}
      {error && <div role="alert" className="notice">{error}<button className="quiet ml-3" onClick={reload}>Reintentar</button></div>}
      {creating && (
        <CreateDevice api={api} gyms={gyms.rows ?? []} onCancel={() => setCreating(false)} onDone={(device) => {
          setCreating(false);
          setSecret({ name: device.name, key: device.api_key ?? "" });
          reload();
        }} />
      )}
      {!creating && rows === null && !error && <p role="status" className="caption">Consultando…</p>}
      {!creating && rows && (rows.length === 0 ? (
        <div className="panel py-10 text-center"><p className="font-semibold">Aún no hay dispositivos.</p></div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-neutral-700">
          <table className="w-full text-left text-sm">
            <thead className="bg-neutral-900"><tr><th className="p-4">Dispositivo</th><th className="p-4">Sucursal</th><th className="p-4">Última conexión</th><th className="p-4">Estado</th><th className="p-4">Acciones</th></tr></thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id} className="border-t border-neutral-700">
                  <td className="p-4 font-semibold">{d.name}</td>
                  <td className="p-4 text-neutral-400">{d.gym}<span className="caption block">{d.tenant}</span></td>
                  <td className="p-4 text-neutral-400">{day(d.last_seen)}</td>
                  <td className="p-4"><StatusBadge tone={d.is_active ? "success" : "error"}>{d.is_active ? "Activo" : "Revocado"}</StatusBadge></td>
                  <td className="p-4">
                    {d.is_active && (
                      <div className="flex flex-wrap gap-2">
                        {(["rotate-key", "revoke"] as const).map((action) =>
                          confirming?.id === d.id && confirming.action === action ? (
                            <button key={action} className="danger btn-sm" disabled={busy} onClick={() => act(d, action)}>{action === "revoke" ? "Confirmar revocación" : "Confirmar nueva llave"}</button>
                          ) : (
                            <button key={action} className="danger-outline btn-sm" disabled={busy} onClick={() => setConfirming({ id: d.id, action })}>{action === "revoke" ? "Revocar" : "Rotar llave"}</button>
                          ),
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}

function KeyNotice({ name, apiKey, onClose }: { name: string; apiKey: string; onClose: () => void }) {
  return (
    <section className="panel grid gap-3" aria-label="Llave del dispositivo">
      <h2 className="font-display text-2xl">Llave de {name}</h2>
      <p className="notice"><strong>Cópiala ahora.</strong> No se vuelve a mostrar. Si rotas la llave, la anterior deja de funcionar y el lector debe configurarse con la nueva.</p>
      <code className="block break-all rounded-lg border border-neutral-700 p-3 text-sm select-all">{apiKey}</code>
      <div className="flex gap-3">
        <button className="secondary" onClick={() => navigator.clipboard?.writeText(apiKey)}>Copiar llave</button>
        <button className="quiet" onClick={onClose}>Ya la guardé</button>
      </div>
    </section>
  );
}

function CreateDevice({ api, gyms, onCancel, onDone }: { api: Api; gyms: StaffGym[]; onCancel: () => void; onDone: (device: Device) => void }) {
  const [form, setForm] = useState({ gym_id: "", name: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { res, body } = await api<Device & ApiError>("platform/devices/", { method: "POST", body: JSON.stringify({ gym_id: Number(form.gym_id), name: form.name.trim() }) });
      if (!res.ok || !body) return setError(failure(body, "No pudimos registrar el dispositivo."));
      onDone(body);
    } catch {
      setError("No pudimos registrar el dispositivo. Revisa tu conexión.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="panel grid gap-5" onSubmit={submit}>
      <h2 className="font-display text-2xl">Registrar dispositivo</h2>
      <div className="grid gap-5 md:grid-cols-2">
        <label className="label">Sucursal *
          <select required className="input mt-2" value={form.gym_id} onChange={(e) => setForm({ ...form, gym_id: e.target.value })}>
            <option value="">Elige una sucursal</option>
            {gyms.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
        <label className="label">Nombre *<input required maxLength={200} className="input mt-2" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /><span className="caption mt-2 block font-normal">Ej.: Torniquete entrada.</span></label>
      </div>
      <p className="caption">Queda vinculado a toda la sucursal. Para limitarlo a un área, Axessa lo configura con el instalador.</p>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="flex gap-3"><button className="primary" disabled={busy}>{busy ? "Registrando…" : "Registrar y ver llave"}</button><button type="button" className="secondary" onClick={onCancel}>Cancelar</button></div>
    </form>
  );
}
