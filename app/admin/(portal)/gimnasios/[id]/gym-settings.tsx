"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Building2, Clock3, CreditCard, DoorOpen, Users, Palette, Settings2 } from "lucide-react";
import { useStaffApi } from "../../../staff-api";
import { useGymExperience, useStaff } from "../../shell";

type Gym = { id: number; name: string; members: number; pending_verification: number };
const SECTIONS = [
  { id: "general", title: "Datos generales", icon: Building2, text: "Nombre, dirección y contacto de esta sucursal.", fields: ["Nombre", "Teléfono", "Calle y número", "Colonia", "Código postal", "Ciudad", "Estado"] },
  { id: "hours", title: "Horarios", icon: Clock3, text: "Días de operación, servicio 24/7 y cierres excepcionales.", fields: [] },
  { id: "plans", title: "Planes y precios", icon: CreditCard, text: "Membresías, beneficios, cupos y conceptos de cobro.", fields: ["Nombre del plan", "Descripción de beneficios", "Cupo por sucursal"] },
  { id: "staff", title: "Personal", icon: Users, text: "Invitaciones, roles y asignación de personal a esta sucursal.", fields: ["Correo del colaborador"] },
  { id: "access", title: "Áreas y accesos", icon: DoorOpen, text: "Áreas permitidas, lectores y dispositivos de acceso.", fields: ["Nombre del área", "Descripción del punto de acceso"] },
  { id: "billing", title: "Cobros y reglas", icon: Settings2, text: "Revisa la conexión de pagos de tu cadena y las reglas de la sucursal.", fields: [] },
  { id: "brand", title: "Identidad visual", icon: Palette, text: "La marca pertenece a la cadena. Define después si una sucursal puede personalizarla.", fields: [] },
] as const;
const DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export default function GymSettings({ id }: { id: string }) {
  const api = useStaffApi();
  const { staff } = useStaff();
  const single = useGymExperience()?.mode === "single";
  const [gym, setGym] = useState<Gym | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [section, setSection] = useState("overview");
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [allDay, setAllDay] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (staff.role !== "owner") return;
    const controller = new AbortController();
    api<Gym[]>("staff/gyms/", { signal: controller.signal }).then(({ res, body }) => {
      if (controller.signal.aborted) return;
      if (!res.ok || !Array.isArray(body)) throw new Error();
      const current = body.find(item => String(item.id) === id);
      if (!current) { setError("No encontramos esta sucursal entre las que puedes administrar."); return; }
      setGym(current);
    }).catch(() => { if (!controller.signal.aborted) setError("No pudimos cargar la sucursal. Intenta nuevamente."); });
    return () => controller.abort();
  }, [api, id, attempt, staff.role]);
  const choose = (next: string) => { setSection(next); setMessage(""); };
  if (staff.role !== "owner") return <p className="notice">Esta configuración es para el propietario de la cadena.</p>;
  if (error) return <div className="panel"><p role="alert" className="mb-4">{error}</p><button className="primary" onClick={() => { setError(""); setAttempt(value => value + 1); }}>Reintentar</button>{!single && <Link className="secondary ml-3" href="/admin/gimnasios">Volver a gimnasios</Link>}</div>;
  if (!gym) return <p role="status">Cargando datos de tu sucursal…</p>;
  const selected = SECTIONS.find(item => item.id === section);
  return <div className="max-w-7xl">
    {/* En un paquete de un solo gym no hay listado al cual volver. */}
    {!single && <Link href="/admin/gimnasios" className="quiet inline-flex gap-2 items-center mb-6"><ArrowLeft size={16} />Todos los gimnasios</Link>}
    <header className="flex flex-wrap justify-between gap-4 mb-8"><div><p className="eyebrow mb-2">{single ? "Mi gimnasio" : "Configuración de sucursal"}</p><h1 className="title">{gym.name}</h1><p className="caption mt-2">Sucursal #{gym.id} · Datos de la consulta del servidor</p></div><Link href={`/admin/socios?gym=${gym.id}`} className="secondary self-center">Ver socios<ArrowRight size={16} /></Link></header>
    <div className="grid gap-4 sm:grid-cols-3 mb-8">
      <div className="panel"><p className="eyebrow">Socios registrados</p><p className="text-3xl font-bold mt-2">{gym.members}</p></div>
      <div className="panel"><p className="eyebrow">Validaciones pendientes</p><p className="text-3xl font-bold mt-2">{gym.pending_verification}</p><Link className="quiet mt-2 inline-block" href={`/admin/verificaciones?gym=${gym.id}`}>Ir a verificaciones</Link></div>
      <div className="panel"><p className="eyebrow">Estado de configuración</p><p className="mt-2 font-semibold">Por verificar</p><p className="caption mt-2">La consulta actual no informa qué ajustes están completos.</p></div>
    </div>
    <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <nav aria-label="Configuración de la sucursal" className="flex overflow-x-auto gap-2 lg:flex-col lg:self-start lg:sticky lg:top-6">
        <button className="nav-link whitespace-nowrap" aria-current={section === "overview" ? "page" : undefined} onClick={() => choose("overview")}>Resumen</button>
        {SECTIONS.map(({ id: key, title, icon: Icon }) => <button key={key} className="nav-link whitespace-nowrap text-left" aria-current={section === key ? "page" : undefined} onClick={() => choose(key)}><Icon size={18} aria-hidden />{title}</button>)}
      </nav>
      <div>
        {section === "overview" ? <><h2 className="font-display text-2xl mb-2">Prepara tu sucursal</h2><p className="muted mb-6">Empieza con los datos y horarios; después revisa planes, personal y accesos.</p>
          <p className="notice mb-6">El nombre y los conteos son reales. Las opciones de edición son una vista previa y todavía no guardan cambios.</p>
          <div className="grid gap-4 xl:grid-cols-2">{SECTIONS.map(({ id: key, title, icon: Icon, text }) => <section key={key} className="card flex flex-col items-start"><Icon size={24} aria-hidden className="mb-4" /><h3 className="font-display text-xl mb-2">{title}</h3><p className="muted mb-4 flex-1">{text}</p><span className="caption mb-4">Edición pendiente de integración</span><button className="secondary" onClick={() => choose(key)}>Revisar sección<ArrowRight size={16} /></button></section>)}</div>
        </> : selected && <section className="panel">
          <h2 className="font-display text-2xl mb-2">{selected.title}</h2><p className="muted mb-6">{selected.text}</p>
          <p className="notice mb-6">Vista previa de edición. Los campos sin datos no significan que estén vacíos en el sistema: aún falta conectar su consulta y guardado.</p>
          <div className="grid gap-5 sm:grid-cols-2">{selected.fields.map(label => { const key = `${section}:${label}`; return <label className="label" key={key}>{label}<input className="input block w-full mt-2" value={draft[key] ?? (section === "general" && label === "Nombre" ? gym.name : "")} placeholder="Por consultar / vista previa" onChange={event => setDraft({ ...draft, [key]: event.target.value })} /></label>; })}</div>
          {section === "hours" && <><label className="flex gap-3 items-center min-h-11 mb-5"><input type="checkbox" checked={allDay} onChange={event => setAllDay(event.target.checked)} />Abierto las 24 horas, todos los días</label>{!allDay && <div className="grid gap-4">{DAYS.map(day => <fieldset key={day} className="border-b border-neutral-700 pb-4"><legend className="font-semibold mb-2">{day}</legend><div className="flex flex-wrap gap-3">{["Apertura", "Cierre"].map(label => <label key={label} className="label">{label}<input className="input block mt-2" type="time" value={draft[`${day}:${label}`] ?? ""} onChange={event => setDraft({ ...draft, [`${day}:${label}`]: event.target.value })} /></label>)}</div></fieldset>)}</div>}</>}
          {section === "staff" && <label className="label block mt-5">Rol propuesto<select className="input block mt-2" value={draft.role ?? "receptionist"} onChange={event => setDraft({ ...draft, role: event.target.value })}><option value="receptionist">Recepción</option><option value="manager">Manager</option></select></label>}
          {(section === "billing" || section === "brand") ? <p className="muted">Se requiere confirmar el alcance por cadena y los permisos antes de habilitar cambios desde esta sucursal.</p> : <button className="primary mt-8" onClick={() => setMessage("Vista previa revisada. No se guardó ningún cambio; tus ajustes permanecen solo mientras estés en esta página.")}>Revisar vista previa</button>}
          {message && <p role="status" className="notice mt-4">{message}</p>}
        </section>}
      </div>
    </div>
  </div>;
}
