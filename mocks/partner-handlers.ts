import { delay, http, HttpResponse } from "msw";

import type { EnrollQuote, Membership, MemberGym, MemberLegalDocument, MemberSession, MemberSessions, PendingCharges } from "../lib/api/types";
import catalogo from "./fixtures/member-gyms/catalogo.json";
import legales from "./fixtures/member-legal/vigentes.json";
import cargoMantenimiento from "./fixtures/pending-charges/mantenimiento.json";
import cargoMensualidad from "./fixtures/pending-charges/mensualidad.json";
import cargoReconexion from "./fixtures/pending-charges/reconexion.json";
import { activeScenario, scenarioFor } from "./scenarios";

// GymPartner, app del socio (docs/14 §13). Simula la lista de gimnasios, la inscripción con un pago
// simulado (no es Stripe), las membresías y el QR de acceso. El escenario "member-app" fija las
// membresías iniciales; lo que cambie el socio (inscribirse) se guarda en este navegador.

const key = () => `mock:partner:${activeScenario("me")}:${activeScenario("member-app")}`;

function memberships(): Membership[] {
  try {
    const saved = localStorage.getItem(key());
    if (saved) return JSON.parse(saved);
  } catch {}
  return structuredClone(scenarioFor("member-app").body) as Membership[];
}
const save = (rows: Membership[]) => {
  try {
    localStorage.setItem(key(), JSON.stringify(rows));
  } catch {}
};

// Errores del escenario (401, 500) aplican a todas las llamadas de la app.
const scenarioError = () => {
  const s = scenarioFor("member-app");
  return s.status === 200 ? null : HttpResponse.json(s.body as object, { status: s.status });
};

const gyms = (): MemberGym[] => {
  const mine = memberships();
  return (catalogo as MemberGym[]).map((gym) => ({ ...gym, membership: mine.find((m) => m.gym.id === gym.id) ?? null }));
};
const findGym = (id: unknown) => gyms().find((g) => g.id === Number(id));

const money = (n: number) => n.toFixed(2);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const human = (d: Date) => d.toLocaleDateString("es-MX", { day: "numeric", month: "long" });

// Cotización de ejemplo (docs/18 GP-UX-02). Regla del mock, no de negocio: primer mes completo
// desde hoy, siguiente mensualidad en un mes y mantenimiento el 15 de enero. El servidor real usa
// el calendario de cobro de la sucursal, el prorrateo y los conceptos del plan (docs/06).
function quote(gym: MemberGym, planId: number): EnrollQuote | null {
  const plan = gym.plans.find((p) => p.id === planId);
  if (!plan) return null;
  const today = new Date();
  const next = new Date(today.getFullYear(), today.getMonth() + 1, today.getDate());
  const until = new Date(next.getTime() - 86400000);
  const maintenance = new Date(today.getFullYear() + 1, 0, 15);
  const enrollment = Number(gym.enrollment_fee);
  const monthly = Number(plan.monthly_price);
  return {
    today: [
      { label: "Inscripción", amount: money(enrollment) },
      { label: `Primer mes · ${plan.name}`, amount: money(monthly), note: `Del ${human(today)} al ${human(until)}` },
    ],
    total_today: money(enrollment + monthly),
    upcoming: [
      { label: `Mensualidad · ${plan.name}`, amount: money(monthly), date: iso(next), note: "Cada mes a partir de esta fecha" },
      { label: "Mantenimiento anual", amount: money(Number(gym.maintenance_fee)), date: iso(maintenance), note: "Una vez al año" },
    ],
  };
}

// Invitaciones (docs/18 §9, decisión 2): mientras el titular no tenga acceso no reserva nuevas.
export function holderBlocked(memberId: number): string | null {
  const membership = memberships().find((m) => m.member_id === memberId);
  if (!membership || membership.access.allowed) return null;
  return "Mientras tu acceso esté bloqueado no puedes reservar invitaciones. Las que ya reservaste se conservan.";
}

// Saldo pendiente según la causa del bloqueo (APP-304). Montos de ejemplo; los decide el servidor.
function pendingFor(m: Membership | undefined): PendingCharges | null {
  switch (m?.access.reason) {
    case "overdue":
    case "payment_pending":
      return structuredClone(cargoMensualidad) as PendingCharges;
    case "maintenance_unpaid":
      return structuredClone(cargoMantenimiento) as PendingCharges;
    case "suspended":
      return structuredClone(cargoReconexion) as PendingCharges;
    default:
      return null;
  }
}
const findMembership = (id: unknown) => memberships().find((m) => m.member_id === Number(id));
const declined = (session?: string) => session?.endsWith("_rechazada");

// ---- Clases y reservas del socio (APP-601 a 603), detrás de NEXT_PUBLIC_GP_CLASS_BOOKING ----
// Mismo horario que la agenda del portal (mocks/world.ts, sessions): Yoga L-M-V 7:00, Spinning
// M-J 19:00, Box sábado 10:00; más Pilates M-J 9:00 y Funcional L-M-V 18:00 para llenar la semana.
// Tiempos de la sucursal: los de class-settings/configurado (abre 7 días antes, cierra 1 hora
// antes, cancelación hasta 2 horas antes). El servidor real aplica también plan y cupo atómico.
const CLASS_PLAN = [
  { activity: "Yoga", room: "Salón 1", instructor: "Ana Torres", days: [1, 3, 5], time: "07:00", minutes: 60, capacity: 18, series: "serie-yoga" },
  { activity: "Pilates", room: "Salón 2", instructor: "Sofía Méndez", days: [2, 4], time: "09:00", minutes: 50, capacity: 10, series: "serie-pilates" },
  { activity: "Funcional", room: "Área funcional", instructor: "Diego Lara", days: [1, 3, 5], time: "18:00", minutes: 45, capacity: 20, series: "serie-funcional" },
  { activity: "Spinning", room: "Estudio de spinning", instructor: "Luis Pérez", days: [2, 4], time: "19:00", minutes: 45, capacity: 15, series: "serie-spinning" },
  { activity: "Box", room: "Salón 1", instructor: "Carla Ruiz", days: [6], time: "10:00", minutes: 60, capacity: 12, series: "serie-box" },
];
const HOUR = 3600000;
const RULES = { open: 7 * 24 * HOUR, close: HOUR, cancel: 2 * HOUR };
const two = (n: number) => String(n).padStart(2, "0");
const localDay = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const at = (value: string) => new Date(value);
const when = (d: Date) => d.toLocaleString("es-MX", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const reservationsKey = () => `mock:partner:${activeScenario("me")}:${activeScenario("member-app")}:reservas`;
function reservations(): string[] {
  try {
    return JSON.parse(localStorage.getItem(reservationsKey()) ?? "null") ?? ["serie-yoga-" + localDay(nextWeekday(1))];
  } catch {
    return [];
  }
}
const saveReservations = (ids: string[]) => {
  try {
    localStorage.setItem(reservationsKey(), JSON.stringify(ids));
  } catch {}
};
// Próximo día de la semana (1 = lunes) a partir de mañana: ahí cae la reserva de ejemplo.
function nextWeekday(target: number) {
  const d = new Date();
  for (let i = 1; i <= 7; i++) {
    const c = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i);
    if (((c.getDay() + 6) % 7) + 1 === target) return c;
  }
  return d;
}
// Ocupación de ejemplo estable por sesión. Llenas: el Box de cada sábado y el Pilates del martes
// (el del jueves sí tiene lugares, para mostrar la alternativa de la misma actividad).
const isFull = (id: string) => id.startsWith("serie-box") || (id.startsWith("serie-pilates") && new Date(`${id.slice(-10)}T12:00:00`).getDay() === 2);
const takenBase = (id: string, capacity: number) => (isFull(id) ? capacity : 2 + ([...id].reduce((a, c) => a + c.charCodeAt(0), 0) % Math.max(1, capacity - 4)));

function sessionView(raw: Omit<MemberSession, "spots_left" | "reserved" | "can_book" | "can_cancel" | "note">, mine: string[], blocked: boolean): MemberSession {
  const now = Date.now();
  const start = at(raw.start).getTime();
  const reserved = mine.includes(raw.id);
  const taken = Math.min(raw.capacity, takenBase(raw.id, raw.capacity) - (isFull(raw.id) && reserved ? 1 : 0) + (reserved ? 1 : 0));
  const spots = Math.max(0, raw.capacity - taken);
  const base = { ...raw, spots_left: spots, reserved, can_book: false, can_cancel: false, note: null as string | null };
  if (raw.status === "cancelled") return { ...base, spots_left: 0, note: "El gimnasio canceló esta clase." };
  if (start <= now) return { ...base, note: "Esta clase ya empezó." };
  if (reserved) {
    const canCancel = now < start - RULES.cancel;
    return { ...base, can_cancel: canCancel, note: canCancel ? null : "Ya no puedes cancelar desde la app: el límite es 2 horas antes." };
  }
  if (blocked) return { ...base, note: "Para reservar necesitas tener tu acceso activo." };
  if (now < start - RULES.open) return { ...base, note: `Las reservas abren el ${when(new Date(start - RULES.open))}.` };
  if (now >= start - RULES.close) return { ...base, note: "Las reservas cerraron 1 hora antes del inicio." };
  if (!spots) return { ...base, note: "No hay lista de espera. Si alguien cancela, se libera un lugar." };
  return { ...base, can_book: true };
}

function gymSessions(gymId: number, from: string, to: string): MemberSession[] | null {
  const gym = findGym(gymId);
  if (!gym || gym.setup_state === "draft") return null;
  const mine = reservations();
  const blocked = !memberships().find((m) => m.gym.id === gymId)?.access.allowed;
  const out: MemberSession[] = [];
  for (let d = new Date(`${from}T12:00:00`); localDay(d) <= to; d.setDate(d.getDate() + 1)) {
    const date = localDay(d);
    const wd = ((d.getDay() + 6) % 7) + 1;
    for (const p of CLASS_PLAN) {
      if (!p.days.includes(wd)) continue;
      const [h, mi] = p.time.split(":").map(Number);
      const end = h * 60 + mi + p.minutes;
      const id = `${p.series}-${date}`;
      // Como en el portal: un Spinning cancelado por el gimnasio el jueves.
      const status = p.activity === "Spinning" && wd === 4 ? "cancelled" : "scheduled";
      out.push(sessionView({ id, activity: p.activity, instructor: p.instructor, room: p.room, start: `${date}T${p.time}`, end: `${date}T${two(Math.floor(end / 60))}:${two(end % 60)}`, capacity: p.capacity, status }, mine, blocked));
    }
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}
const sessionById = (id: string) => {
  const date = id.slice(-10);
  const gym = (catalogo as MemberGym[]).find((g) => g.setup_state !== "draft");
  return gym ? gymSessions(gym.id, date, date)?.find((s) => s.id === id) ?? null : null;
};
const conflict = (code: string, message: string) => HttpResponse.json({ code, message, detail: null }, { status: 409 });

export const partnerHandlers = [
  http.get("*/api/gyms/:gymId/sessions/", async ({ params, request }) => {
    await delay(250);
    const failed = scenarioError();
    if (failed) return failed;
    const url = new URL(request.url);
    const from = url.searchParams.get("from") ?? localDay(new Date());
    const to = url.searchParams.get("to") ?? from;
    const sessions = gymSessions(Number(params.gymId), from, to);
    if (!sessions) return HttpResponse.json({ booking_enabled: false, booking_rules: null, sessions: [] } satisfies MemberSessions);
    return HttpResponse.json({
      booking_enabled: true,
      booking_rules: "Reservas desde 7 días antes hasta 1 hora antes del inicio. Puedes cancelar hasta 2 horas antes.",
      sessions,
    } satisfies MemberSessions);
  }),

  http.post("*/api/sessions/:sessionId/reservations/", async ({ params }) => {
    await delay(300);
    const failed = scenarioError();
    if (failed) return failed;
    const session = sessionById(String(params.sessionId));
    if (!session) return HttpResponse.json({ code: "NOT_FOUND", message: "No encontramos la clase.", detail: null }, { status: 404 });
    if (session.reserved) return HttpResponse.json(session);
    if (!session.can_book) return conflict(session.spots_left ? "BOOKING_CLOSED" : "CLASS_FULL", session.note ?? "No se puede reservar esta clase.");
    saveReservations([...reservations(), session.id]);
    return HttpResponse.json(sessionById(session.id));
  }),

  http.delete("*/api/sessions/:sessionId/reservations/", async ({ params }) => {
    await delay(300);
    const failed = scenarioError();
    if (failed) return failed;
    const session = sessionById(String(params.sessionId));
    if (!session?.reserved) return HttpResponse.json(session ?? { code: "NOT_FOUND", message: "No encontramos la clase.", detail: null }, { status: session ? 200 : 404 });
    if (!session.can_cancel) return conflict("CANCEL_CLOSED", session.note ?? "Ya no puedes cancelar esta reserva.");
    saveReservations(reservations().filter((id) => id !== session.id));
    return HttpResponse.json(sessionById(session.id));
  }),

  http.get("*/api/gyms/", async () => {
    await delay(200);
    return scenarioError() ?? HttpResponse.json(gyms());
  }),

  http.get("*/api/gyms/:gymId/", async ({ params }) => {
    await delay(150);
    const failed = scenarioError();
    if (failed) return failed;
    const gym = findGym(params.gymId);
    return gym ? HttpResponse.json(gym) : HttpResponse.json({ detail: "No encontrado." }, { status: 404 });
  }),

  http.post("*/api/gyms/:gymId/enroll/", async ({ params, request }) => {
    await delay(300);
    const failed = scenarioError();
    if (failed) return failed;
    const gym = findGym(params.gymId);
    if (!gym) return HttpResponse.json({ detail: "No encontrado." }, { status: 404 });
    if (gym.setup_state === "draft") return HttpResponse.json({ detail: "Este gimnasio todavía no acepta inscripciones." }, { status: 409 });
    if (gym.membership) return HttpResponse.json({ detail: "Ya tienes una membresía en este gimnasio." }, { status: 409 });
    const input = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const errors: Record<string, string> = {};
    if (!gym.plans.some((p) => p.id === input.plan_id)) errors.plan_id = "Elige un plan.";
    if (!String(input.first_name ?? "").trim()) errors.first_name = "Escribe tu nombre.";
    if (!String(input.last_name ?? "").trim()) errors.last_name = "Escribe tus apellidos.";
    if (!/^\d{10}$/.test(String(input.phone ?? ""))) errors.phone = "El celular debe tener 10 dígitos.";
    if (input.accepted !== true) errors.accepted = "Debes aceptar los términos.";
    if (Object.keys(errors).length) return HttpResponse.json(errors, { status: 400 });
    // En producción es la liga de Stripe Checkout. En la demo, una pantalla local de pago simulado.
    // La sesión simulada lleva el plan elegido, como la sesión de Stripe lo guarda en el backend.
    const session = `demo_${input.plan_id}_${Date.now().toString(36)}`;
    return HttpResponse.json({ url: `/gimnasios/${gym.id}/pago-demo?session_id=${session}` });
  }),

  http.get("*/api/gyms/:gymId/legal-documents/", async ({ params }) => {
    await delay(150);
    const failed = scenarioError();
    if (failed) return failed;
    return findGym(params.gymId) ? HttpResponse.json(legales as MemberLegalDocument[]) : HttpResponse.json({ detail: "No encontrado." }, { status: 404 });
  }),

  http.post("*/api/plans/:planId/quote/", async ({ params }) => {
    await delay(200);
    const failed = scenarioError();
    if (failed) return failed;
    const planId = Number(params.planId);
    const gym = gyms().find((g) => g.plans.some((p) => p.id === planId));
    const result = gym && quote(gym, planId);
    return result ? HttpResponse.json(result) : HttpResponse.json({ code: "NOT_FOUND", message: "Plan no encontrado.", detail: null }, { status: 404 });
  }),

  http.post("*/api/gyms/:gymId/enroll/finish/", async ({ params, request }) => {
    await delay(400);
    const failed = scenarioError();
    if (failed) return failed;
    const gym = findGym(params.gymId);
    if (!gym) return HttpResponse.json({ detail: "No encontrado." }, { status: 404 });
    if (gym.membership) return HttpResponse.json(gym);
    const { session_id } = (await request.json().catch(() => ({}))) as { session_id?: string };
    if (!session_id?.startsWith("demo_")) return HttpResponse.json({ detail: "No encontramos tu pago. No se creó tu membresía." }, { status: 402 });
    if (session_id.endsWith("_rechazada"))
      return HttpResponse.json({ detail: "Tu banco rechazó el cobro (simulación). No se creó tu membresía; puedes intentar de nuevo." }, { status: 402 });
    const planId = Number(session_id.match(/^demo_(\d+)_/)?.[1]);
    const plan = gym.plans.find((p) => p.id === planId) ?? gym.plans[0];
    const created: Membership = {
      member_id: 7000 + Math.floor(Math.random() * 900) + 100,
      gym: { id: gym.id, name: gym.name },
      kind: "member",
      status: "active",
      verification_status: "pending",
      subscription: { status: "active", plan: plan?.name ?? "Mensual" },
      access: { allowed: false, reason: "pending_validation", message: "Completa tu validación en mostrador para activar tu acceso." },
    };
    save([...memberships(), created]);
    return HttpResponse.json({ ...gym, membership: created });
  }),

  http.get("*/api/me/memberships/", async () => {
    await delay(150);
    return scenarioError() ?? HttpResponse.json(memberships());
  }),

  http.post("*/api/access/qr/", async ({ request }) => {
    await delay(200);
    const failed = scenarioError();
    if (failed) return failed;
    const { member_id } = (await request.json().catch(() => ({}))) as { member_id?: number };
    const membership = memberships().find((m) => m.member_id === member_id);
    if (!membership?.access.allowed) return HttpResponse.json({ code: "ACCESS_DENIED", message: "Sin acceso en este momento.", detail: null }, { status: 403 });
    return HttpResponse.json({ token: `DEMO-NO-VALIDO-${member_id}-${crypto.randomUUID()}`, expires_in: 30 });
  }),

  // ---- Recuperación de pagos (APP-303, APP-304), detrás de la bandera NEXT_PUBLIC_GP_PAYMENT_RECOVERY ----
  http.get("*/api/me/memberships/:memberId/pending-charges/", async ({ params }) => {
    await delay(200);
    const failed = scenarioError();
    if (failed) return failed;
    const pending = pendingFor(findMembership(params.memberId));
    return pending
      ? HttpResponse.json(pending)
      : HttpResponse.json({ code: "NOTHING_TO_PAY", message: "No tienes saldo pendiente.", detail: null }, { status: 409 });
  }),

  http.post("*/api/me/memberships/:memberId/pay/", async ({ params }) => {
    await delay(250);
    const failed = scenarioError();
    if (failed) return failed;
    const membership = findMembership(params.memberId);
    if (!pendingFor(membership)) return HttpResponse.json({ code: "NOTHING_TO_PAY", message: "No tienes saldo pendiente.", detail: null }, { status: 409 });
    const session = `demo_pay_${Date.now().toString(36)}`;
    return HttpResponse.json({ url: `/gimnasios/${membership!.gym.id}/pago-demo?flow=pay&member=${membership!.member_id}&session_id=${session}` });
  }),

  http.post("*/api/me/memberships/:memberId/pay/finish/", async ({ params, request }) => {
    await delay(400);
    const failed = scenarioError();
    if (failed) return failed;
    const { session_id } = (await request.json().catch(() => ({}))) as { session_id?: string };
    const membership = findMembership(params.memberId);
    if (!membership) return HttpResponse.json({ code: "NOT_FOUND", message: "No encontramos tu membresía.", detail: null }, { status: 404 });
    if (membership.access.allowed) return HttpResponse.json(membership);
    if (!session_id?.startsWith("demo_pay_") || declined(session_id))
      return HttpResponse.json({ code: "PAYMENT_FAILED", message: "Tu banco rechazó el cobro (simulación). Tu saldo sigue pendiente.", detail: null }, { status: 402 });
    const updated: Membership = {
      ...membership,
      status: "active",
      subscription: membership.subscription && { ...membership.subscription, status: "active" },
      access: { allowed: true, reason: "ok", message: "Pago recibido. Tu membresía está al corriente." },
    };
    save(memberships().map((m) => (m.member_id === updated.member_id ? updated : m)));
    return HttpResponse.json(updated);
  }),

  http.post("*/api/me/payment-method/", async ({ request }) => {
    await delay(250);
    const failed = scenarioError();
    if (failed) return failed;
    const { member_id } = (await request.json().catch(() => ({}))) as { member_id?: number };
    const membership = findMembership(member_id);
    if (!membership) return HttpResponse.json({ code: "NOT_FOUND", message: "No encontramos tu membresía.", detail: null }, { status: 404 });
    const session = `demo_card_${Date.now().toString(36)}`;
    return HttpResponse.json({ url: `/gimnasios/${membership.gym.id}/pago-demo?flow=card&member=${membership.member_id}&session_id=${session}` });
  }),

  http.post("*/api/me/payment-method/finish/", async ({ request }) => {
    await delay(300);
    const failed = scenarioError();
    if (failed) return failed;
    const { session_id } = (await request.json().catch(() => ({}))) as { session_id?: string };
    if (!session_id?.startsWith("demo_card_") || declined(session_id))
      return HttpResponse.json({ code: "CARD_DECLINED", message: "Tu banco no aceptó la tarjeta (simulación). Seguimos usando la anterior.", detail: null }, { status: 402 });
    return HttpResponse.json({ brand: "Visa", last4: "4242", message: "Guardamos tu tarjeta. La usaremos en tus próximos cobros." });
  }),
];
