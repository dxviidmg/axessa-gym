"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { CalendarPlus, Check, Circle } from "lucide-react";

import { ADMIN_MODULES } from "@/lib/admin-modules";
import { demoRows } from "@/lib/demo-data";
import type { ClassSettings } from "@/lib/api/types";
import { formatDuration, isConfigured } from "@/lib/class-settings";
import { branchHref } from "@/lib/navigation";
import {
  DAY_NAMES,
  STATE_LABEL,
  sessionState,
  cancelSessions,
  endTime,
  formatDay,
  planSessions,
  sessionDates,
  weekday,
  type Activity,
  type Room,
  type Session,
} from "@/lib/class-schedule";
import { usePrototype, type DemoRow } from "../../../prototype-store";
import type { components } from "@/lib/api/schema";
import { useStaffApi } from "../../../staff-api";
import { useStaff } from "../../shell";
import { StatusBadge } from "../../../ui";

// Agenda de clases de la sucursal (RN-75 a RN-79). Una clase necesita un salón y una actividad:
// si faltan, la pantalla lo dice y lleva a crearlos en lugar de mostrar un formulario que no sirve.

// Con mocks, salones, actividades y clases de ejemplo según el modo y el estado de la sucursal.
const defaults = (id: string, gymId: number) => demoRows(id, String(gymId)) ?? ADMIN_MODULES.find((m) => m.id === id)?.rows ?? [];
const activeRows = (rows: DemoRow[]) => rows.filter((r) => r.active !== "Inactivo");

const toRoom = (r: DemoRow): Room => ({ name: r.name, capacity: Number(r.capacity), opens: r.opens || "00:00", closes: r.closes || "23:59" });
const toActivity = (r: DemoRow): Activity => ({ name: r.name, instructor: r.instructor, minutes: Number(r.minutes), capacity: Number(r.capacity) });
const toSession = (r: DemoRow): Session => ({ ...(r as unknown as Session), capacity: Number(r.capacity) });
const toRow = (s: Session): DemoRow => ({ ...s, capacity: String(s.capacity) });

// Datos reales (sin mocks): salones, actividades y clases del backend.
type ApiRoom = components["schemas"]["ClassRoom"];
type ApiActivity = components["schemas"]["ClassActivity"];
type ApiSession = components["schemas"]["StaffClassSession"];
type Reservation = components["schemas"]["StaffSessionReservation"];
const isoDay = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const fromApi = (s: ApiSession): Session & { booked: number } => ({
  id: String(s.id),
  // El servidor solo dice si es de una serie; se agrupa por actividad, salón y hora para contar «las siguientes».
  series: s.series ? `serie-${s.activity.id}-${s.room.id}-${s.start.slice(11)}` : String(s.id),
  activity: s.activity.name, room: s.room.name, instructor: s.instructor, start: s.start, end: s.end,
  capacity: s.capacity, booked: s.booked, status: s.status === "cancelled" ? "cancelled" : "scheduled",
});

const nowLocal = () => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

type Draft = { activity: string; room: string; date: string; time: string; capacity: string; repeat: "once" | "weekly"; weekdays: number[]; until: string };

export default function ClassesAgenda({ gymId }: { gymId: number }) {
  const { staff } = useStaff();
  const store = usePrototype();
  const live = demoRows("salones", String(gymId)) === null;
  const [remote, setRemote] = useState<{ rooms: ApiRoom[]; activities: ApiActivity[]; sessions: ApiSession[]; loaded: boolean; error: string }>({ rooms: [], activities: [], sessions: [], loaded: false, error: "" });
  const [reload, setReload] = useState(0);
  const [past, setPast] = useState(false);
  const rooms = live
    ? remote.rooms.filter((r) => r.is_active).map((r) => ({ name: r.name, capacity: r.capacity, opens: r.opens_at, closes: r.closes_at }))
    : activeRows(store.rows[`${gymId}:salones`] ?? defaults("salones", gymId)).map(toRoom);
  const activities = live
    ? remote.activities.filter((a) => a.is_active).map((a) => ({ name: a.name, instructor: a.instructor, minutes: a.minutes, capacity: a.capacity }))
    : activeRows(store.rows[`${gymId}:actividades`] ?? defaults("actividades", gymId)).map(toActivity);
  const scope = `${gymId}:clases`;
  const sessions = useMemo(
    () => (live ? remote.sessions.map(fromApi) : (store.rows[scope] ?? defaults("clases", gymId)).map(toSession)),
    [live, remote.sessions, store.rows, scope, gymId],
  );
  const canSchedule = staff.role === "owner" || staff.role === "manager";
  const owner = staff.role === "owner";

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [roomFilter, setRoomFilter] = useState("");
  const [cancelling, setCancelling] = useState<Session | null>(null);
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const api = useStaffApi();
  const [settings, setSettings] = useState<ClassSettings | null | "error">(null);

  useEffect(() => {
    let active = true;
    api<ClassSettings>(`staff/gyms/${gymId}/class-settings/`)
      .then(({ res, body }) => active && setSettings(res.ok && body ? body : "error"))
      .catch(() => active && setSettings("error"));
    return () => {
      active = false;
    };
  }, [api, gymId]);
  useEffect(() => {
    if (!live) return;
    let current = true;
    // El servidor limita el rango a 62 días: próximas hacia adelante, anteriores hacia atrás.
    const [from, to] = past ? [isoDay(-62), isoDay(0)] : [isoDay(0), isoDay(62)];
    Promise.all([
      api<ApiRoom[]>(`staff/gyms/${gymId}/rooms/`),
      api<ApiActivity[]>(`staff/gyms/${gymId}/activities/`),
      api<ApiSession[]>(`staff/gyms/${gymId}/sessions/?from=${from}&to=${to}`),
    ])
      .then(([r, a, s]) => {
        if (!current) return;
        if (r.res.ok && a.res.ok && s.res.ok && Array.isArray(r.body) && Array.isArray(a.body) && Array.isArray(s.body))
          setRemote({ rooms: r.body, activities: a.body, sessions: s.body, loaded: true, error: "" });
        else setRemote((x) => ({ ...x, error: "No pudimos consultar las clases. Intenta de nuevo." }));
      })
      .catch(() => current && setRemote((x) => ({ ...x, error: "No pudimos consultar las clases. Revisa tu conexión." })));
    return () => {
      current = false;
    };
  }, [api, gymId, live, past, reload]);
  const heading = useRef<HTMLHeadingElement>(null);

  const ready = rooms.length > 0 && activities.length > 0;

  const start = () => {
    const activity = activities[0];
    const room = rooms[0];
    setDraft({
      activity: activity.name,
      room: room.name,
      date: today(),
      time: "",
      capacity: String(Math.min(activity.capacity, room.capacity)),
      repeat: "once",
      weekdays: [],
      until: "",
    });
    setError("");
    setMessage("");
    setOpen(true);
  };

  // Al cambiar actividad o salón, el cupo propuesto es el menor entre el cupo de la actividad y el aforo.
  const change = (patch: Partial<Draft>) =>
    setDraft((d) => {
      if (!d) return d;
      const next = { ...d, ...patch };
      if (patch.activity || patch.room) {
        const a = activities.find((x) => x.name === next.activity)!;
        const r = rooms.find((x) => x.name === next.room)!;
        next.capacity = String(Math.min(a.capacity, r.capacity));
      }
      // El día de la semana propuesto sigue a la primera fecha mientras el owner no elija otros.
      if (patch.repeat === "weekly" && !d.weekdays.length) next.weekdays = [weekday(next.date)];
      if (patch.date && d.weekdays.length === 1 && d.weekdays[0] === weekday(d.date)) next.weekdays = [weekday(patch.date)];
      return next;
    });

  const showServerError = (body: { message?: string; detail?: { fields?: Record<string, string[]> } } | null, fallback: string) =>
    [body?.message ?? fallback, ...Object.values(body?.detail?.fields ?? {}).flat()].join(" ");

  const saveLive = async () => {
    if (!draft) return;
    const activity = remote.activities.find((a) => a.is_active && a.name === draft.activity);
    const room = remote.rooms.find((r) => r.is_active && r.name === draft.room);
    if (!activity || !room) return setError("Elige una actividad y un salón activos.");
    setBusy(true);
    try {
      const { res, body } = await api<ApiSession[] & { message?: string; detail?: { fields?: Record<string, string[]> } }>(`staff/gyms/${gymId}/sessions/`, {
        method: "POST",
        body: JSON.stringify({
          activity_id: activity.id, room_id: room.id, start: `${draft.date}T${draft.time}`, capacity: Number(draft.capacity),
          ...(draft.repeat === "weekly" ? { repeat_weekly: true, weekdays: draft.weekdays, until: draft.until } : {}),
        }),
      });
      if (!res.ok || !Array.isArray(body)) return setError(showServerError(body as never, "No pudimos programar la clase."));
      setOpen(false);
      setError("");
      setMessage(body.length === 1 ? `Clase programada el ${formatDay(body[0].start.slice(0, 10))}.` : `${body.length} clases programadas.`);
      setReload((n) => n + 1);
      requestAnimationFrame(() => heading.current?.focus());
    } catch {
      setError("No pudimos programar la clase. Revisa tu conexión.");
    } finally {
      setBusy(false);
    }
  };

  const cancelLive = async (s: Session, scopeChoice: "one" | "following", reason: string) => {
    setBusy(true);
    try {
      const { res, body } = await api<{ cancelled?: number[]; message?: string }>(`staff/gyms/${gymId}/sessions/${s.id}/cancel/`, {
        method: "POST", body: JSON.stringify({ scope: scopeChoice === "one" ? "this" : "following", reason }),
      });
      if (!res.ok) return setMessage(body?.message ?? "No pudimos cancelar la clase.");
      setCancelling(null);
      setMessage(`${body?.cancelled?.length === 1 ? "Clase cancelada" : `${body?.cancelled?.length ?? 0} clases canceladas`}. Se avisa por correo a los socios con reserva.`);
      setReload((n) => n + 1);
    } catch {
      setMessage("No pudimos cancelar la clase. Revisa tu conexión.");
    } finally {
      setBusy(false);
    }
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    if (live) return void saveLive();
    const activity = activities.find((a) => a.name === draft.activity)!;
    const room = rooms.find((r) => r.name === draft.room)!;
    const result = planSessions(
      { activity, room, date: draft.date, time: draft.time, capacity: Number(draft.capacity), repeat: draft.repeat, weekdays: draft.weekdays, until: draft.until },
      sessions,
      `serie-${sessions.length + 1}`,
    );
    if ("error" in result) return setError(result.error);
    store.setRows(scope, [...sessions, ...result.sessions].sort((a, b) => a.start.localeCompare(b.start)).map(toRow));
    store.log(scope, `Programar ${activity.name}`, `${result.sessions.length} clase(s) en ${room.name}`);
    setOpen(false);
    setMessage(
      result.sessions.length === 1
        ? `Clase programada el ${formatDay(result.sessions[0].start.slice(0, 10))}. Solo en la demostración.`
        : `${result.sessions.length} clases programadas. Solo en la demostración.`,
    );
    requestAnimationFrame(() => heading.current?.focus());
  };

  const now = nowLocal();
  const upcoming = sessions
    .filter((s) => (past ? s.end <= now : s.end > now) && (!roomFilter || s.room === roomFilter))
    .sort((a, b) => (past ? b.start.localeCompare(a.start) : a.start.localeCompare(b.start)));
  const byDay = upcoming.reduce<Record<string, Session[]>>((acc, s) => {
    (acc[s.start.slice(0, 10)] ??= []).push(s);
    return acc;
  }, {});

  const selectedActivity = draft ? activities.find((a) => a.name === draft.activity) : undefined;
  const selectedRoom = draft ? rooms.find((r) => r.name === draft.room) : undefined;

  return (
    <div className="grid max-w-5xl gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 ref={heading} tabIndex={-1} className="title mb-2">Clases</h1>
          <p className="muted max-w-2xl">Agenda de la sucursal. Cada clase es una actividad en un salón, en un día y hora.</p>
        </div>
        {ready && canSchedule && !open && (
          <button className="primary" onClick={start}>
            <CalendarPlus size={18} aria-hidden />
            Programar clase
          </button>
        )}
      </div>
      {!live && (
        <p className="notice">
          <strong>Modo demostración.</strong> Las clases se guardan solo en este navegador mientras no recargues. No se avisa a ningún socio.
        </p>
      )}
      {live && remote.error && (
        <div role="alert" className="notice">
          {remote.error}
          <button className="quiet ml-3" onClick={() => setReload((n) => n + 1)}>Reintentar</button>
        </div>
      )}

      <BookingNotice settings={settings} gymId={gymId} owner={owner} />

      {(!live || remote.loaded) && !ready && <Prerequisites gymId={gymId} rooms={rooms.length} activities={activities.length} owner={owner} />}

      {open && draft && selectedActivity && selectedRoom && (
        <form className="panel grid gap-5" onSubmit={save} aria-labelledby="schedule-title">
          <h2 id="schedule-title" className="font-display text-2xl">Programar clase</h2>
          <div className="grid gap-5 md:grid-cols-2">
            <label className="label">
              Actividad
              <select className="input mt-2" value={draft.activity} onChange={(e) => change({ activity: e.target.value })}>
                {activities.map((a) => (
                  <option key={a.name}>{a.name}</option>
                ))}
              </select>
              <span className="caption mt-2 block font-normal">
                {selectedActivity.instructor} · {selectedActivity.minutes} min · cupo {selectedActivity.capacity}
              </span>
            </label>
            <label className="label">
              Salón
              <select className="input mt-2" value={draft.room} onChange={(e) => change({ room: e.target.value })}>
                {rooms.map((r) => (
                  <option key={r.name}>{r.name}</option>
                ))}
              </select>
              <span className="caption mt-2 block font-normal">
                Aforo {selectedRoom.capacity} · disponible de {selectedRoom.opens} a {selectedRoom.closes}
              </span>
            </label>
            <label className="label">
              {draft.repeat === "weekly" ? "Primera fecha" : "Fecha"}
              <input required type="date" min={today()} className="input mt-2" value={draft.date} onChange={(e) => change({ date: e.target.value })} />
            </label>
            <label className="label">
              Hora de inicio
              <input required type="time" className="input mt-2" value={draft.time} onChange={(e) => change({ time: e.target.value })} />
              <span className="caption mt-2 block font-normal">
                {draft.time ? `Termina a las ${endTime(draft.time, selectedActivity.minutes)}.` : "La hora de fin se calcula con la duración de la actividad."}
              </span>
            </label>
            <label className="label">
              Cupo de esta clase
              <input required type="number" min={1} max={selectedRoom.capacity} className="input mt-2" value={draft.capacity} onChange={(e) => change({ capacity: e.target.value })} />
              <span className="caption mt-2 block font-normal">Máximo {selectedRoom.capacity}, el aforo del salón.</span>
            </label>
          </div>

          <fieldset className="grid gap-3">
            <legend className="label mb-2">¿Se repite?</legend>
            <div className="flex flex-wrap gap-4">
              <label className="flex min-h-11 items-center gap-2">
                <input type="radio" name="repeat" checked={draft.repeat === "once"} onChange={() => change({ repeat: "once" })} />
                Solo una vez
              </label>
              <label className="flex min-h-11 items-center gap-2">
                <input type="radio" name="repeat" checked={draft.repeat === "weekly"} onChange={() => change({ repeat: "weekly" })} />
                Cada semana
              </label>
            </div>
            {draft.repeat === "weekly" && (
              <>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Días de la semana">
                  {DAY_NAMES.map((day, index) => {
                    const n = index + 1;
                    const on = draft.weekdays.includes(n);
                    return (
                      <label key={day} className={`flex min-h-11 items-center gap-2 rounded-lg border px-3 ${on ? "border-white" : "border-neutral-700"}`}>
                        <input type="checkbox" checked={on} onChange={() => change({ weekdays: on ? draft.weekdays.filter((d) => d !== n) : [...draft.weekdays, n].sort() })} />
                        {day}
                      </label>
                    );
                  })}
                </div>
                <WeeklySummary draft={draft} />
                <label className="label max-w-xs">
                  Hasta
                  <input required type="date" min={draft.date} className="input mt-2" value={draft.until} onChange={(e) => change({ until: e.target.value })} />
                </label>
              </>
            )}
          </fieldset>

          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button className="primary" disabled={busy}>{busy ? "Programando…" : "Programar"}</button>
            <button type="button" className="secondary" onClick={() => setOpen(false)}>
              Cancelar
            </button>
          </div>
        </form>
      )}

      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}

      {(ready || sessions.length > 0) && (
        <section className="grid gap-4" aria-labelledby="agenda-title">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="grid gap-2">
              <h2 id="agenda-title" className="text-xl font-bold">{past ? "Clases anteriores" : "Próximas clases"}</h2>
              <div className="segmented w-fit" role="group" aria-label="Qué clases ver">
                <button type="button" aria-pressed={!past} onClick={() => setPast(false)}>Próximas</button>
                <button type="button" aria-pressed={past} onClick={() => setPast(true)}>Anteriores</button>
              </div>
            </div>
            {rooms.length > 1 && (
              <label className="label">
                Salón
                <select className="input mt-2" value={roomFilter} onChange={(e) => setRoomFilter(e.target.value)}>
                  <option value="">Todos los salones</option>
                  {rooms.map((r) => (
                    <option key={r.name}>{r.name}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {past && <p className="caption">Una clase aparece como concluida al pasar su hora de fin. No indica quién asistió.</p>}
          {!upcoming.length ? (
            <div className="panel py-10 text-center">
              <p className="font-semibold">{past ? "Aún no hay clases concluidas." : "No hay clases programadas."}</p>
              {!past && <p className="muted mt-2">{canSchedule ? "Usa “Programar clase” para crear la primera." : "Cuando el gerente o el propietario programen clases, aparecerán aquí."}</p>}
            </div>
          ) : (
            Object.entries(byDay).map(([day, list]) => (
              <div key={day} className="grid gap-2">
                <h3 className="eyebrow first-letter:uppercase">{formatDay(day)}</h3>
                <ul className="grid gap-2">
                  {list.map((s) => (
                    <li key={s.id} className={`panel flex flex-wrap items-center justify-between gap-3 ${sessionState(s, now) !== "scheduled" ? "opacity-70" : ""}`}>
                      <div>
                        <p className="font-semibold">
                          {s.start.slice(11)}–{s.end.slice(11)} · {s.activity}
                        </p>
                        <p className="caption mt-1">
                          {s.room} · {s.instructor} · {(s as Session & { booked?: number }).booked ?? 0} de {s.capacity} lugares reservados
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        {live && (s as Session & { booked?: number }).booked ? (
                          <button className="quiet btn-sm" aria-expanded={viewing === s.id} onClick={() => setViewing(viewing === s.id ? null : s.id)}>
                            Ver reservas
                          </button>
                        ) : null}
                        <StatusBadge tone={sessionState(s, now) === "scheduled" ? "info" : "neutral"}>{STATE_LABEL[sessionState(s, now)]}</StatusBadge>
                        {canSchedule && sessionState(s, now) === "scheduled" && (
                          <button className="danger-outline btn-sm" onClick={() => setCancelling(s)}>
                            Cancelar clase
                          </button>
                        )}
                      </div>
                      {viewing === s.id && <ReservationList gymId={gymId} sessionId={s.id} />}
                      {cancelling?.id === s.id && (
                        <CancelForm
                          busy={busy}
                          session={s}
                          series={sessions.filter((x) => x.series === s.series && sessionState(x, now) === "scheduled" && x.start >= s.start).length}
                          onClose={() => setCancelling(null)}
                          onConfirm={(scopeChoice, reason) => {
                            if (live) return void cancelLive(s, scopeChoice, reason);
                            store.setRows(scope, cancelSessions(sessions, s, scopeChoice).map(toRow));
                            store.log(scope, `Cancelar ${s.activity}`, reason);
                            setCancelling(null);
                            setMessage("Clase cancelada. En producción se avisaría a los socios con reserva.");
                          }}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </section>
      )}
    </div>
  );
}

// Socios con reserva confirmada en una clase (solo con datos reales).
function ReservationList({ gymId, sessionId }: { gymId: number; sessionId: string }) {
  const api = useStaffApi();
  const [state, setState] = useState<Reservation[] | "error" | null>(null);
  useEffect(() => {
    let current = true;
    api<Reservation[]>(`staff/gyms/${gymId}/sessions/${sessionId}/reservations/`)
      .then(({ res, body }) => current && setState(res.ok && Array.isArray(body) ? body : "error"))
      .catch(() => current && setState("error"));
    return () => {
      current = false;
    };
  }, [api, gymId, sessionId]);
  if (state === null) return <p role="status" className="caption w-full">Consultando reservas…</p>;
  if (state === "error") return <p role="alert" className="error w-full">No pudimos consultar las reservas.</p>;
  if (!state.length) return <p className="caption w-full">Nadie tiene reserva en esta clase.</p>;
  return (
    <ul className="grid w-full gap-1 border-t border-neutral-700 pt-3">
      {state.map((r) => (
        <li key={r.member_id} className="caption">{r.name}</li>
      ))}
    </ul>
  );
}

function BookingNotice({ settings, gymId, owner }: { settings: ClassSettings | null | "error"; gymId: number; owner: boolean }) {
  if (settings === null) return null;
  if (settings === "error") return <p className="caption">No pudimos consultar los tiempos de reserva.</p>;
  if (!isConfigured(settings))
    return (
      <p className="notice">
        <strong>Tus socios aún no pueden reservar:</strong> faltan los tiempos de reserva de la sucursal.{" "}
        {owner ? <Link className="link" href={branchHref(gymId, "salones", "reservas")}>Configurarlos</Link> : "Pídele al propietario que los configure."}
      </p>
    );
  return (
    <p className="caption">
      Reservas: abren {formatDuration(settings.open_before)}, cierran {formatDuration(settings.close_before)} y se pueden cancelar hasta {formatDuration(settings.cancel_before)}. Sin lista de espera.{" "}
      {owner && <Link className="link" href={branchHref(gymId, "salones", "reservas")}>Cambiar</Link>}
    </p>
  );
}

function WeeklySummary({ draft }: { draft: Draft }) {
  if (!draft.date || !draft.until || !draft.weekdays.length || draft.until < draft.date) return null;
  const dates = sessionDates(draft);
  if (!dates.length) return <p className="caption">Con esos días no cae ninguna clase en ese periodo.</p>;
  return (
    <p className="caption" aria-live="polite">
      Se crearán {dates.length} {dates.length === 1 ? "clase" : "clases"}: la primera el {formatDay(dates[0])} y la última el {formatDay(dates[dates.length - 1])}.
    </p>
  );
}

function Prerequisites({ gymId, rooms, activities, owner }: { gymId: number; rooms: number; activities: number; owner: boolean }) {
  const steps = [
    { done: rooms > 0, title: "Crea al menos un salón", text: "Dónde se da la clase y cuántas personas caben.", href: `${branchHref(gymId, "salones")}?nuevo=1` },
    { done: activities > 0, title: "Crea al menos una actividad", text: "Qué clase es (Yoga, Spinning…), quién la da y cuánto dura.", href: `${branchHref(gymId, "salones", "actividades")}&nuevo=1` },
  ];
  return (
    <section className="panel grid gap-4" aria-labelledby="prereq-title">
      <div>
        <h2 id="prereq-title" className="text-xl font-bold">Antes de programar clases</h2>
        <p className="muted mt-1">
          {owner ? "Una clase necesita un salón y una actividad. Créalos en Configurar › Salones y actividades." : "Una clase necesita un salón y una actividad. Pídele al propietario que los cree."}
        </p>
      </div>
      <ol className="grid gap-3">
        {steps.map((step) => (
          <li key={step.title} className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-700 pt-3">
            <div className="flex items-start gap-3">
              {step.done ? <Check size={20} aria-hidden className="mt-0.5" /> : <Circle size={20} aria-hidden className="mt-0.5" />}
              <div>
                <p className="font-semibold">
                  {step.title}
                  <span className="sr-only">{step.done ? " (hecho)" : " (pendiente)"}</span>
                </p>
                <p className="caption mt-1">{step.text}</p>
              </div>
            </div>
            {owner && !step.done && (
              <Link className="secondary" href={step.href}>
                Ir a crear
              </Link>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function CancelForm({
  session,
  series,
  busy,
  onClose,
  onConfirm,
}: {
  busy: boolean;
  session: Session;
  series: number;
  onClose: () => void;
  onConfirm: (scope: "one" | "following", reason: string) => void;
}) {
  const [choice, setChoice] = useState<"one" | "following">("one");
  const [reason, setReason] = useState("");
  return (
    <form
      className="grid w-full gap-3 border-t border-neutral-700 pt-4"
      onSubmit={(e) => {
        e.preventDefault();
        onConfirm(choice, reason.trim());
      }}
    >
      {series > 1 && (
        <fieldset className="flex flex-wrap gap-4">
          <legend className="label mb-2">¿Qué quieres cancelar?</legend>
          <label className="flex min-h-11 items-center gap-2">
            <input type="radio" name={`c-${session.id}`} checked={choice === "one"} onChange={() => setChoice("one")} />
            Solo esta clase
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <input type="radio" name={`c-${session.id}`} checked={choice === "following"} onChange={() => setChoice("following")} />
            Esta y las siguientes ({series})
          </label>
        </fieldset>
      )}
      <label className="label">
        Motivo
        <input required className="input mt-2" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ej.: El instructor no puede asistir" />
      </label>
      <div className="flex gap-3">
        <button className="danger" disabled={busy}>{busy ? "Cancelando…" : "Cancelar clase"}</button>
        <button type="button" className="secondary" onClick={onClose}>
          Volver
        </button>
      </div>
    </form>
  );
}
