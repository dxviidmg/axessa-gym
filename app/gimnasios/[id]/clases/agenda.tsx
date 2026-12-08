"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CalendarCheck, Clock, MapPin, User, X } from "lucide-react";

import type { MemberSession, MemberSessions } from "@/lib/api/types";
import { FEATURES } from "@/lib/features";
import { useApi } from "../../use-api";

// Agenda de clases del socio (APP-601 a 603, docs/18 §14): los próximos 7 días a partir de hoy,
// que es lo que abarca la ventana de reservas. El servidor dice en cada clase si se puede
// reservar o cancelar y por qué no; aquí no se calculan tiempos ni cupos.

const two = (n: number) => String(n).padStart(2, "0");
const isoDay = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const week = () => {
  const today = new Date();
  return Array.from({ length: 7 }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + i));
};
const dayLabel = (d: Date, i: number) => (i === 0 ? "Hoy" : d.toLocaleDateString("es-MX", { weekday: "short" }).replace(".", ""));
const longDay = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" });
const hour = (value: string) => value.slice(11, 16);

// Clase sin lugares: programada, sin reserva propia y con cupo agotado.
const full = (s: MemberSession) => s.status === "scheduled" && !s.reserved && s.spots_left === 0 && s.note !== "Esta clase ya empezó.";

// Qué hacer con una clase llena: la siguiente de la misma actividad con lugares o, si no hay, el
// siguiente día con alguna clase disponible.
function Alternative({ s, sessions, onGo }: { s: MemberSession; sessions: MemberSession[]; onGo: (target: MemberSession) => void }) {
  const later = sessions.filter((o) => o.can_book && o.start > s.start);
  const same = later.find((o) => o.activity === s.activity);
  const other = later[0];
  const when = (o: MemberSession) => `${new Date(`${o.start.slice(0, 10)}T12:00:00`).toLocaleDateString("es-MX", { weekday: "long", day: "numeric" })} · ${o.start.slice(11, 16)}`;
  if (same)
    return (
      <button type="button" className="secondary mt-4 w-full" onClick={() => onGo(same)}>
        Ver {same.activity} del {when(same)}
      </button>
    );
  if (other)
    return (
      <>
        <p className="mt-3 text-sm text-neutral-300">No hay otra clase de {s.activity} con lugares en los próximos 7 días.</p>
        <button type="button" className="secondary mt-3 w-full" onClick={() => onGo(other)}>
          Ver la siguiente clase con lugares
        </button>
      </>
    );
  return <p className="mt-3 text-sm text-neutral-300">No hay otras clases con lugares en los próximos 7 días.</p>;
}

export default function ClassAgenda() {
  const { id } = useParams<{ id: string }>();
  const api = useApi();
  const [days] = useState(week);
  const [selected, setSelected] = useState(() => isoDay(days[0]));
  const [data, setData] = useState<MemberSessions | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [busy, setBusy] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  // Reservar y cancelar se confirman en una ventana, para evitar toques por accidente.
  const [confirm, setConfirm] = useState<{ session: MemberSession; action: "book" | "cancel" } | null>(null);
  const [message, setMessage] = useState<{ id: string; text: string; tone: "ok" | "error" } | null>(null);

  const fetchWeek = useCallback(async () => {
    try {
      const { res, body } = await api(`/api/gyms/${id}/sessions/?from=${isoDay(days[0])}&to=${isoDay(days[6])}`);
      return res.ok && body?.sessions ? (body as MemberSessions) : null;
    } catch {
      return null;
    }
  }, [api, id, days]);

  const apply = (value: MemberSessions | null) => {
    setData(value);
    setState(value ? "ready" : "error");
  };

  useEffect(() => {
    if (!FEATURES.classBooking) return;
    let active = true;
    fetchWeek().then((value) => {
      if (!active) return;
      apply(value);
      // Si hoy ya no hay clases por delante, se abre el primer día que sí tiene.
      const today = isoDay(days[0]);
      const upcoming = value?.sessions.filter((s) => s.status === "scheduled" && s.note !== "Esta clase ya empezó.") ?? [];
      if (!upcoming.some((s) => s.start.startsWith(today)) && upcoming[0]) setSelected(upcoming[0].start.slice(0, 10));
    });
    return () => {
      active = false;
    };
  }, [fetchWeek, days]);

  if (!FEATURES.classBooking)
    return (
      <div className="grid gap-4">
        <p role="status" className="notice">Las reservas de clases todavía no están disponibles en la app.</p>
        <Link href={`/gimnasios/${id}`} className="secondary w-full">Volver a mi acceso</Link>
      </div>
    );

  const act = async (session: MemberSession, action: "book" | "cancel"): Promise<void> => {
    setBusy(session.id);
    setMessage(null);
    try {
      const { res, body } = await api(`/api/sessions/${session.id}/reservations/`, { method: action === "book" ? "POST" : "DELETE" });
      if (res.ok && body?.id) {
        setData((prev) => (prev ? { ...prev, sessions: prev.sessions.map((s) => (s.id === body.id ? body : s)) } : prev));
        setMessage({
          id: session.id,
          tone: "ok",
          text: action === "book" ? `Reservaste ${session.activity} el ${longDay(session.start.slice(0, 10))} a las ${hour(session.start)}.` : "Cancelaste tu reserva y liberaste el lugar.",
        });
      } else {
        setMessage({ id: session.id, tone: "error", text: body?.message ?? "No pudimos completar la acción. Intenta de nuevo." });
        apply(await fetchWeek());
      }
    } catch {
      setMessage({ id: session.id, tone: "error", text: "No pudimos completar la acción. Intenta de nuevo." });
    } finally {
      setBusy(null);
    }
  };

  const sessions = data?.sessions ?? [];
  // Desde una clase llena: abrir el día de la alternativa y resaltar esa clase un momento.
  const goTo = (target: MemberSession) => {
    setSelected(target.start.slice(0, 10));
    setFocus(target.id);
    setTimeout(() => document.getElementById(`clase-${target.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
    setTimeout(() => setFocus(null), 2000);
  };
  const ofDay = sessions.filter((s) => s.start.startsWith(selected));
  const mine = sessions.filter((s) => s.reserved && s.status === "scheduled");

  return (
    <>
      <Link href={`/gimnasios/${id}`} className="mb-[15px] inline-block min-h-12 py-[11px] font-bold underline">
        Volver a mi acceso
      </Link>
      <h1 className="title mb-2">Clases</h1>
      <p className="mb-5 text-neutral-300">Próximos 7 días. Reserva tu lugar en la clase que quieras.</p>

      {state === "loading" && <p className="text-neutral-400" role="status">Cargando clases…</p>}
      {state === "error" && (
        <div role="alert" className="grid gap-3">
          <p>No pudimos cargar las clases.</p>
          <button type="button" className="secondary w-full" onClick={() => { setState("loading"); void fetchWeek().then(apply); }}>Reintentar</button>
        </div>
      )}

      {state === "ready" && data && !data.booking_enabled && (
        <p role="status" className="notice">Este gimnasio todavía no abre reservas de clases. Vuelve pronto.</p>
      )}

      {state === "ready" && data?.booking_enabled && (
        <div className="grid gap-5">
          {mine.length > 0 && (
            <section className="card grid gap-3" aria-labelledby="mine-title">
              <h2 id="mine-title" className="flex items-center gap-2 font-display text-2xl">
                <CalendarCheck size={22} aria-hidden />
                Mis reservas
              </h2>
              <ul className="grid gap-2">
                {mine.map((s) => (
                  <li key={s.id}>
                    <button type="button" className="gp-mine-row" onClick={() => setSelected(s.start.slice(0, 10))}>
                      <span className="font-semibold">{s.activity}</span>
                      <span className="text-sm text-neutral-300">
                        {longDay(s.start.slice(0, 10))} · {hour(s.start)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="gp-days" role="group" aria-label="Elegir día">
            {days.map((d, i) => {
              const iso = isoDay(d);
              const count = sessions.filter((s) => s.start.startsWith(iso) && s.status === "scheduled").length;
              const reserved = sessions.some((s) => s.start.startsWith(iso) && s.reserved && s.status === "scheduled");
              return (
                <button key={iso} type="button" aria-pressed={iso === selected} onClick={() => setSelected(iso)} aria-label={`${longDay(iso)}, ${count} clases${reserved ? ", con reserva" : ""}`}>
                  <span className="gp-day-name">{dayLabel(d, i)}</span>
                  <span className="gp-day-num">{d.getDate()}</span>
                  <span className={`gp-day-dot ${reserved ? "is-mine" : count ? "" : "is-empty"}`} aria-hidden />
                </button>
              );
            })}
          </div>

          <section aria-labelledby="day-title" className="grid gap-3">
            <h2 id="day-title" className="font-display text-2xl first-letter:uppercase">{longDay(selected)}</h2>
            {ofDay.length === 0 && <p className="text-neutral-300">No hay clases este día.</p>}
            {ofDay.map((s) => (
              <article
                key={s.id}
                id={`clase-${s.id}`}
                className={`gp-class ${s.reserved ? "is-mine" : ""} ${s.status === "cancelled" ? "is-cancelled" : ""} ${full(s) ? "is-full" : ""} ${focus === s.id ? "is-focus" : ""}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-sm text-neutral-300">
                      <Clock size={14} aria-hidden />
                      {hour(s.start)} – {hour(s.end)}
                    </p>
                    <h3 className="mt-1 font-display text-[1.6rem] leading-tight">{s.activity}</h3>
                  </div>
                  {s.reserved && s.status === "scheduled" ? (
                    <span className="gp-tag is-mine">Reservada</span>
                  ) : s.status === "cancelled" ? (
                    <span className="gp-tag">Cancelada</span>
                  ) : (
                    <span className="gp-tag">{s.spots_left ? `${s.spots_left} lugares` : "Llena"}</span>
                  )}
                </div>
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-neutral-300">
                  <span className="inline-flex items-center gap-1.5"><User size={14} aria-hidden />{s.instructor}</span>
                  <span className="inline-flex items-center gap-1.5"><MapPin size={14} aria-hidden />{s.room}</span>
                </p>
                {full(s) && <p className="mt-2 text-sm font-semibold">{s.capacity} de {s.capacity} lugares ocupados</p>}
                {s.note && <p className="mt-2 text-sm text-neutral-200">{s.note}</p>}
                {full(s) && <Alternative s={s} sessions={sessions} onGo={goTo} />}
                {s.can_book && (
                  <button type="button" className="primary mt-4 w-full" disabled={busy === s.id} onClick={() => setConfirm({ session: s, action: "book" })}>
                    Reservar
                  </button>
                )}
                {/* Cancelar queda como enlace pequeño y siempre pide confirmación. */}
                {s.reserved && s.can_cancel && (
                  <div className="mt-3 flex justify-end">
                    <button type="button" className="gp-small-link" disabled={busy === s.id} onClick={() => setConfirm({ session: s, action: "cancel" })}>
                      Cancelar reserva
                    </button>
                  </div>
                )}
                {message?.id === s.id && (
                  <p role={message.tone === "error" ? "alert" : "status"} className={`mt-3 text-sm ${message.tone === "error" ? "error" : "font-semibold"}`}>
                    {message.text}
                  </p>
                )}
              </article>
            ))}
          </section>

          {data.booking_rules && <p className="text-sm text-neutral-300">{data.booking_rules}</p>}
          <p className="text-sm text-neutral-400">Tu reserva no sustituye tu acceso al gimnasio y la clase puede cancelarse por el gimnasio; si pasa, te avisaremos.</p>
        </div>
      )}
      {confirm && (
        <ConfirmDialog
          key={`${confirm.session.id}:${confirm.action}`}
          session={confirm.session}
          action={confirm.action}
          rules={data?.booking_rules ?? null}
          busy={busy === confirm.session.id}
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            await act(confirm.session, confirm.action);
            setConfirm(null);
          }}
        />
      )}
    </>
  );
}

// Ventana de confirmación para reservar o cancelar. Muestra la clase completa para que el socio
// confirme que es la correcta. Sin cleanup que cierre el diálogo: cerrar dispara onClose y en
// desarrollo el efecto se monta dos veces.
function ConfirmDialog({
  session,
  action,
  rules,
  busy,
  onClose,
  onConfirm,
}: {
  session: MemberSession;
  action: "book" | "cancel";
  rules: string | null;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  const book = action === "book";
  return (
    <dialog ref={ref} className="gp-dialog" aria-labelledby="confirm-title" onClose={onClose} onCancel={(e) => busy && e.preventDefault()}>
      <div className="flex items-start justify-between gap-3">
        <h2 id="confirm-title" className="font-display text-[1.6rem] leading-tight">{book ? "¿Reservar esta clase?" : "¿Cancelar tu reserva?"}</h2>
        <button type="button" className="gp-dialog-close" aria-label="Cerrar" disabled={busy} onClick={onClose}>
          <X size={18} aria-hidden />
        </button>
      </div>
      <div className="gp-dialog-class">
        <p className="font-display text-2xl">{session.activity}</p>
        <p className="mt-1 first-letter:uppercase">
          {longDay(session.start.slice(0, 10))} · {hour(session.start)} – {hour(session.end)}
        </p>
        <p className="mt-1 text-sm text-neutral-300">
          {session.instructor} · {session.room}
        </p>
      </div>
      <p className="text-sm text-neutral-300">
        {book ? rules ?? "Tu lugar queda apartado al confirmar." : "Tu lugar se libera y otra persona podrá tomarlo. Si después quieres volver, tendrás que reservar de nuevo si aún hay lugares."}
      </p>
      <div className="grid gap-3">
        <button type="button" className={book ? "primary w-full" : "gp-danger w-full"} disabled={busy} onClick={() => void onConfirm()}>
          {busy ? (book ? "Reservando…" : "Cancelando…") : book ? "Confirmar reserva" : "Sí, cancelar reserva"}
        </button>
        <button type="button" className="secondary w-full" disabled={busy} onClick={onClose}>
          {book ? "Volver" : "Mantener mi reserva"}
        </button>
      </div>
    </dialog>
  );
}
