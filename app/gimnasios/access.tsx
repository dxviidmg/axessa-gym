"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAppSession } from "../session-context";
import Link from "next/link";
import { AlertTriangle, CalendarDays, Camera, CheckCircle2, CreditCard, IdCard, Lock, QrCode, RefreshCw, UserCheck } from "lucide-react";
import { ScanQr, useWakeLock } from "./scan-qr";

import { FEATURES } from "@/lib/features";
import { canShowGuestQr } from "@/lib/guest-access";
import GuestPasses, { useGuestPasses } from "./guest-passes";
import { type Membership, useApi } from "./use-api";

// Un solo código QR a la vez por membresía (docs/18 §11 y §13): el del socio o el de un invitado
// autorizado, en un carrusel de tarjetas que se desliza. Solo la tarjeta del centro muestra código,
// para que el lector de la entrada no lea el equivocado.
type Subject = { id: string; kind: "host" | "guest"; name: string; passId?: number };
type Qr = { subjectId: string; token: string; expiresAt: number; seconds: number };

// Hora actual fuera del render (solo se llama en eventos y temporizadores).
const clock = () => Date.now();
const format = (seconds: number) => `0:${String(seconds).padStart(2, "0")}`;

export default function Access({ gymId }: { gymId?: number }) {
  const { ready } = useAppSession();
  const api = useApi();
  const [memberships, setMemberships] = useState<Membership[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { res, body } = await api("/api/me/memberships/");
      if (!res.ok) throw new Error(`${res.status}`);
      setError(null);
      setMemberships(gymId === undefined ? body : (body as Membership[]).filter((m) => m.gym.id === gymId));
    } catch {
      setError("No pudimos consultar tu acceso. Intenta de nuevo.");
    }
  }, [api, gymId]);

  useEffect(() => {
    if (!ready) return;
    const first = setTimeout(() => void load(), 0);
    const interval = setInterval(() => void load(), 15000);
    return () => {
      clearTimeout(first);
      clearInterval(interval);
    };
  }, [ready, load]);

  if (error && !memberships)
    return (
      <p role="status" className="notice">
        {error}
        <button className="quiet block" onClick={() => void load()}>Reintentar</button>
      </p>
    );

  if (!memberships) return <p className="text-neutral-400">Cargando…</p>;

  if (memberships.length === 0)
    return (
      <div className="my-[26px] card">
        <h2 className="mb-2 font-display text-[1.75rem] font-medium">Aún no tienes membresía</h2>
        <p className="text-neutral-300">Acude a recepción para dar de alta tu membresía.</p>
      </div>
    );

  return (
    <div>
      {error && <p className="error" role="alert">{error}</p>}
      {memberships.map((m) => (
        <MembershipAccess key={m.member_id} m={m} reload={load} />
      ))}
    </div>
  );
}

function MembershipAccess({ m, reload }: { m: Membership; reload: () => Promise<void> }) {
  const api = useApi();
  const guests = useGuestPasses(m.member_id);
  const [selected, setSelected] = useState<string | null>(null);
  // El socio pidió ver un código: la tarjeta queda en pantalla (cargando, visible o vencido) hasta
  // que lo oculte. Así cambiar de persona o regenerar no hace saltar la pantalla.
  const [open, setOpen] = useState(false);
  const [qr, setQr] = useState<Qr | null>(null);
  const [pending, setPending] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  // Modo escaneo: el código a pantalla completa sobre blanco (más luz para el lector, sin el fondo oscuro).
  const [scanMode, setScanMode] = useState(false);

  const subjects: Subject[] = [
    ...(m.access.allowed ? [{ id: "host", kind: "host" as const, name: "Tú" }] : []),
    ...(guests.data?.passes ?? []).filter((p) => canShowGuestQr(p, now)).map((p) => ({ id: `guest-${p.id}`, kind: "guest" as const, name: p.name, passId: p.id })),
  ];
  const current = subjects.find((s) => s.id === selected) ?? subjects[0];
  const mine = qr && current && qr.subjectId === current.id ? qr : null;
  const secondsLeft = mine ? Math.max(0, Math.ceil((mine.expiresAt - now) / 1000)) : 0;
  const expired = Boolean(mine) && secondsLeft === 0;
  const showingCode = open && Boolean(mine) && !pending && !expired;
  // La pantalla no se apaga mientras hay un código vigente a la vista.
  useWakeLock(showingCode);

  // Cuenta regresiva mientras el código está vigente.
  useEffect(() => {
    if (!qr) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= qr.expiresAt) clearInterval(id);
    }, 250);
    return () => clearInterval(id);
  }, [qr]);

  const request = async (subject: Subject) => {
    setOpen(true);
    setPending(true);
    setQrError(null);
    try {
      const { res, body } =
        subject.kind === "host"
          ? await api("/api/access/qr/", { method: "POST", body: JSON.stringify({ member_id: m.member_id }) })
          : await api(`/api/me/guest-passes/${subject.passId}/qr/?member_id=${m.member_id}`, { method: "POST" });
      if (!res.ok || !body?.token || !(body.expires_in > 0)) {
        // El acceso o el pase cambió: se vuelve a consultar y se explica.
        setOpen(false);
        if (subject.kind === "host") await reload();
        else await guests.refresh().catch(() => {});
        setQrError(body?.message ?? (subject.kind === "host" ? "No pudimos generar tu código. Intenta de nuevo." : "No pudimos generar el código de tu invitado."));
        return;
      }
      const t = clock();
      setNow(t);
      setQr({ subjectId: subject.id, token: body.token, expiresAt: t + body.expires_in * 1000, seconds: body.expires_in });
    } catch {
      setOpen(false);
      setQrError("No pudimos generar el código. Intenta de nuevo.");
    } finally {
      setPending(false);
    }
  };

  // Cambiar de persona (al deslizar el carrusel o tocar un punto). Si la tarjeta estaba abierta se
  // genera de inmediato el código de la persona elegida; las demás tarjetas no muestran código.
  const select = (subject: Subject) => {
    if (subject.id === current?.id) return;
    setSelected(subject.id);
    setQrError(null);
    if (open) void request(subject);
  };

  const hide = () => {
    setOpen(false);
    setScanMode(false);
    setQr(null);
  };

  // Carrusel deslizable de tarjetas de acceso (docs/18 §13): la tarjeta que queda centrada es la
  // activa. Los puntos y las flechas del teclado también la mueven.
  const track = useRef<HTMLDivElement>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeIndex = Math.max(0, subjects.findIndex((s) => s.id === current?.id));
  const step = () => {
    const el = track.current;
    const slide = el?.querySelector<HTMLElement>(".gp-slide");
    return el && slide ? slide.offsetWidth + parseFloat(getComputedStyle(el).columnGap || "0") : 0;
  };
  const goTo = (index: number, smooth = true) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: index * step(), behavior: smooth ? "smooth" : "auto" });
  };
  const onScroll = () => {
    if (settle.current) clearTimeout(settle.current);
    // Se elige cuando el deslizamiento termina, para no generar códigos a medio gesto.
    settle.current = setTimeout(() => {
      const el = track.current;
      const size = step();
      if (!el || !size) return;
      const index = Math.min(subjects.length - 1, Math.max(0, Math.round(el.scrollLeft / size)));
      if (subjects[index]) select(subjects[index]);
    }, 120);
  };
  // Al abrir la tarjeta, el carrusel arranca en la persona elegida.
  useEffect(() => {
    if (open) goTo(activeIndex, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const ticket = (s: Subject, active: boolean) => {
    const own = active ? mine : null;
    return (
      <article className="gp-ticket" aria-live={active ? "polite" : undefined} aria-busy={active && pending} aria-hidden={!active}>
        <header className="gp-ticket-head">
          <span className="gp-ticket-brand">BELLWORT</span>
          <span>{s.kind === "host" ? "Socio" : "Invitado"}</span>
        </header>
        <div className="gp-ticket-qr">
          {own && !pending ? (
            <>
              <button type="button" className="block h-full w-full" disabled={expired} onClick={() => setScanMode(true)} aria-label="Ampliar el código sobre fondo blanco">
                <ScanQr
                  key={own.token}
                  value={own.token}
                  className={`gp-qr-fade ${expired ? "gp-qr-expired" : ""}`}
                  label={s.kind === "host" ? "Mi código QR de acceso" : `Código QR de ${s.name}`}
                />
              </button>
              {expired && (
                <div className="gp-ticket-overlay">
                  <p className="font-bold">El código venció</p>
                  <button type="button" className="gp-ticket-button" onClick={() => void request(s)}>
                    <RefreshCw size={16} aria-hidden />
                    Generar otro
                  </button>
                </div>
              )}
            </>
          ) : active ? (
            <div className="gp-skeleton" role="status" aria-label="Generando código" />
          ) : (
            // Tarjeta que no está al centro: sin código, para que nunca haya dos a la vista.
            <div className="gp-ticket-idle">
              <QrCode size={40} aria-hidden />
              <span>Desliza para mostrarlo</span>
            </div>
          )}
        </div>
        <p className="gp-ticket-name">{s.kind === "host" ? "Tú" : s.name}</p>
        <p className="gp-ticket-gym">{m.gym.name}</p>
        <div className="gp-ticket-bar" aria-hidden>
          <span style={{ width: own && !pending ? `${(secondsLeft / own.seconds) * 100}%` : "100%" }} />
        </div>
        <p className="gp-ticket-time tabular-nums">
          {!active ? (s.kind === "host" ? "Tu código" : "Pase del invitado") : pending || !own ? "Generando código…" : expired ? "Vencido" : `Vence en ${format(secondsLeft)}`}
        </p>
      </article>
    );
  };

  const qrPanel = current && (
    <div className="grid gap-4">
      {open ? (
        <div className="grid gap-3">
          <div
            ref={track}
            className={`gp-carousel ${subjects.length > 1 ? "" : "gp-carousel-single"}`}
            onScroll={subjects.length > 1 ? onScroll : undefined}
            tabIndex={subjects.length > 1 ? 0 : undefined}
            role={subjects.length > 1 ? "region" : undefined}
            aria-roledescription={subjects.length > 1 ? "carrusel" : undefined}
            aria-label={subjects.length > 1 ? "Códigos de acceso. Desliza o usa las flechas para cambiar de persona." : undefined}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" && activeIndex < subjects.length - 1) goTo(activeIndex + 1);
              if (e.key === "ArrowLeft" && activeIndex > 0) goTo(activeIndex - 1);
            }}
          >
            {subjects.map((s, i) => (
              <div key={s.id} className={`gp-slide ${i === activeIndex ? "is-active" : ""}`} aria-roledescription="tarjeta" aria-label={`${i + 1} de ${subjects.length}`}>
                {ticket(s, i === activeIndex)}
              </div>
            ))}
          </div>
          {subjects.length > 1 && (
            <div className="gp-dots" role="group" aria-label="Elegir tarjeta">
              {subjects.map((s, i) => (
                <button key={s.id} type="button" aria-pressed={i === activeIndex} aria-label={s.kind === "host" ? "Tu código" : `Código de ${s.name}`} onClick={() => goTo(i)} />
              ))}
              <span className="gp-dots-label" aria-hidden>
                {activeIndex + 1} de {subjects.length}
              </span>
            </div>
          )}
          {mine?.token.startsWith("DEMO-") && <p className="caption text-center">QR de demostración. No permite entrar al gimnasio.</p>}
          <button type="button" className="quiet mx-auto" onClick={hide}>
            Ocultar código
          </button>
        </div>
      ) : (
        <>
          <button type="button" className="primary w-full" disabled={pending} onClick={() => void request(current)}>
            {current.kind === "host" ? "Mostrar mi QR" : `Mostrar QR de ${current.name}`}
          </button>
          {subjects.length > 1 && (
            <p className="text-center text-sm text-neutral-300">
              Al abrirlo, desliza la tarjeta para ver el código de {subjects.filter((s) => s.kind === "guest").map((s) => s.name.split(" ")[0]).join(", ")}.
            </p>
          )}
        </>
      )}
      {qrError && <p className="error" role="alert">{qrError}</p>}
      {scanMode && showingCode && mine && (
        <button
          type="button"
          className="fixed inset-0 z-[90] flex flex-col items-center justify-center gap-4 bg-white px-6 text-black"
          onClick={() => setScanMode(false)}
          aria-label="Cerrar el modo escaneo"
        >
          <span className="block aspect-square w-[min(80vw,22rem)]">
            <ScanQr value={mine.token} label={current.kind === "host" ? "Mi código QR de acceso" : `Código QR de ${current.name}`} />
          </span>
          <span className="font-display text-2xl">{current.kind === "host" ? "Tú" : current.name}</span>
          <span className="tabular-nums text-neutral-700">Vence en {format(secondsLeft)}</span>
          <span className="text-sm text-neutral-500">Acércalo al lector · Toca para cerrar</span>
        </button>
      )}
    </div>
  );

  return (
    <section>
      {m.access.reason === "pending_validation" ? (
        <ValidationRequired gymName={m.gym.name} />
      ) : (
        <div className="mb-[14px] mt-[26px] card">
          <p className="mb-1 text-sm text-neutral-400">{m.gym.name}</p>
          <h2 className="mb-2 flex items-center gap-2 font-display text-[1.75rem] font-medium">
            {m.access.allowed ? <CheckCircle2 size={24} aria-hidden className="shrink-0" /> : <Lock size={22} aria-hidden className="shrink-0" />}
            {m.access.allowed ? "Puedes entrar" : titleFor(m)}
          </h2>
          <p className="mb-[18px] leading-[1.55] text-neutral-300">{m.access.message}</p>
          <Recovery m={m} />
          {m.access.allowed && qrPanel}
          {/* Reservar clases (APP-601 a 603), detrás de NEXT_PUBLIC_GP_CLASS_BOOKING. */}
          {m.access.allowed && FEATURES.classBooking && (
            <Link href={`/gimnasios/${m.gym.id}/clases`} className="secondary mt-3 w-full">
              <CalendarDays size={16} aria-hidden />
              Reservar una clase
            </Link>
          )}
        </div>
      )}
      {/* Titular sin acceso pero con un invitado autorizado: el código del invitado va aparte. */}
      {!m.access.allowed && qrPanel && (
        <div className="mb-[14px] card">
          <h2 className="mb-3 font-display text-2xl">Código de tu invitado</h2>
          {qrPanel}
        </div>
      )}
      <p className="mb-3 text-[0.82rem] text-neutral-400">
        {m.access.allowed
          ? m.subscription
            ? `Membresía activa · ${m.subscription.plan}`
            : "Pase vigente"
          : m.access.reason === "pending_validation"
            ? "Acceso bloqueado · Validación presencial pendiente"
            : "Acceso no disponible"}
      </p>
      <GuestPasses memberId={m.member_id} state={guests} />
    </section>
  );
}

// Un título por causa (docs/06 §11, docs/18 GP-UX-07 y 08). El detalle y cómo resolverlo vienen en
// access.message del servidor. Los códigos llegan en minúsculas.
// Validación presencial pendiente (docs/18 §10): encabezado rojo con letra blanca y marco rojo
// sobre la tarjeta del tema. El estado se entiende por el texto y los iconos, no solo por el color.
const VALIDATION_STEPS: [typeof IdCard, string][] = [
  [IdCard, "Lleva tu INE, pasaporte u otra identificación oficial."],
  [UserCheck, "El personal valida tus datos."],
  [Camera, "Te toman una fotografía."],
];

function ValidationRequired({ gymName }: { gymName: string }) {
  return (
    <div className="action-required mb-[14px] mt-[26px] card" role="status">
      <div className="action-required-band">
        <span className="action-required-icon">
          <AlertTriangle size={20} aria-hidden />
        </span>
        <span>
          <span className="block text-sm font-extrabold uppercase tracking-[0.14em]">Acción requerida</span>
          <span className="block text-[0.9rem] font-medium">Tu acceso está bloqueado</span>
        </span>
      </div>
      <div className="p-6">
      <p className="mb-1 text-sm text-neutral-400">{gymName}</p>
      <h2 className="mb-1 font-display text-[1.75rem] font-medium">Completa tu validación en mostrador</h2>
      <ol className="my-4 grid gap-3" aria-label="Qué hacer en recepción">
        {VALIDATION_STEPS.map(([Icon, text]) => (
          <li key={text} className="flex items-center gap-3 text-[0.95rem]">
            <span className="inline-grid size-8 shrink-0 place-items-center rounded-full border border-current">
              <Icon size={16} aria-hidden />
            </span>
            {text}
          </li>
        ))}
      </ol>
      <p className="flex items-center gap-[10px] rounded-xl border border-dashed border-neutral-600 px-[14px] py-3 text-sm text-neutral-300">
        <Lock size={18} aria-hidden className="shrink-0" />
        Tu QR se activa al terminar la validación.
      </p>
      </div>
    </div>
  );
}

// Acciones para resolver un bloqueo por pago (docs/18 §9, APP-303 y APP-304). Detrás de la bandera
// NEXT_PUBLIC_GP_PAYMENT_RECOVERY: apagada, el mensaje del servidor indica pagar en recepción.
const PAY_LABEL: Record<string, string> = {
  overdue: "Pagar ahora",
  payment_pending: "Pagar ahora",
  maintenance_unpaid: "Pagar mantenimiento",
  suspended: "Reconectar mi membresía",
};
const CARD_REASONS = ["overdue", "payment_pending", "suspended", "pending_card"];

function Recovery({ m }: { m: Membership }) {
  if (!FEATURES.paymentRecovery) return null;
  const pay = PAY_LABEL[m.access.reason];
  // En gracia (past_due con acceso) también conviene cambiar la tarjeta antes de perder el acceso.
  const card = CARD_REASONS.includes(m.access.reason) || (m.access.allowed && m.subscription?.status === "past_due");
  if (!pay && !card) return null;
  const base = `/gimnasios/${m.gym.id}`;
  return (
    <div className="mb-[18px] grid gap-3">
      {pay && (
        <Link href={`${base}/pagar?member=${m.member_id}`} className="primary w-full">
          {pay}
        </Link>
      )}
      {card && (
        <Link href={`${base}/tarjeta?member=${m.member_id}`} className={pay ? "secondary w-full" : "primary w-full"}>
          <CreditCard size={16} aria-hidden />
          {m.access.reason === "pending_card" ? "Agregar tarjeta" : "Actualizar tarjeta"}
        </Link>
      )}
    </div>
  );
}

function titleFor(m: Membership) {
  switch (m.access.reason) {
    case "payment_pending":
    case "overdue":
      return "Tienes un pago pendiente";
    case "maintenance_unpaid":
      return "Mantenimiento pendiente";
    case "suspended":
      return "Membresía suspendida";
    case "canceled":
    case "rescinded":
      return "Membresía terminada";
    case "plan_expired":
      return "Tu plan venció";
    case "no_visits_left":
      return "Ya usaste tus visitas";
    case "outside_hours":
      return "Fuera de horario";
    case "area_closed":
      return "Cerrado temporalmente";
    case "org_inactive":
      return "Sucursal sin servicio";
    case "pending_validation":
    case "identity_pending":
      return "Completa tu validación en mostrador";
    case "identity_rejected":
      return "Tu identificación no fue aceptada";
    case "pending_card":
      return "Falta tu tarjeta";
    default:
      return "Acceso no disponible";
  }
}
