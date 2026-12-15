// Módulos de solo lectura del portal que leen del backend real (docs/api/openapi.yaml). Cada lector
// arma la ruta y convierte la respuesta a las filas que ya pinta el módulo (misma forma que mocks/world.ts).
// Con mocks activos (demoRows) no se usan.
export type LiveRow = Record<string, string>;
export type LiveContext = { plans: { id: number; name: string }[] };
// write: alta (POST a `path`) y edición (PUT a `path{id}/` con el cuerpo completo). toBody regresa el
// cuerpo o un texto con el motivo por el que no se puede enviar.
type Reader = {
  path: (gymId: string) => string;
  rows: (body: unknown, ctx: LiveContext) => LiveRow[];
  note?: string;
  needsPlans?: boolean;
  write?: { toBody: (draft: LiveRow, ctx: LiveContext) => Record<string, unknown> | string };
};

const CONCEPTS: Record<string, string> = {
  enrollment: "Inscripción", monthly: "Mensualidad", upgrade: "Upgrade de plan", maintenance: "Mantenimiento",
  reconnection: "Reconexión", extension: "Días extra", pass: "Pase", product: "Producto",
};
const dash = (value: string | null | undefined) => value ?? "—";

type PaymentRow = {
  charge_id: number; member: string; concept: string; amount: string; status: string;
  due_date: string; paid_at: string | null; folio: string | null; fee: string | null; net: string | null;
};
type RiskRow = { member_id: number; name: string; status: string; grace_until: string | null; reconnection_deadline: string | null; owes: string };
type ReportRow = { date: string; accesses: number; rejected: number; new_members: number; income: string };
type AuditRow = { id: number; at: string; gym_id: number | null; actor: string; action: string; object_type: string; object_id: number | null; reason: string | null };

type Room = { id: number; name: string; capacity: number; opens_at: string; closes_at: string; is_active: boolean };
type Activity = { id: number; name: string; instructor: string; minutes: number; capacity: number; plan_ids: number[]; is_active: boolean };
const state = (active: boolean) => (active ? "Activo" : "Inactivo");

export const LIVE_READERS: Record<string, Reader> = {
  salones: {
    path: (gym) => `staff/gyms/${gym}/rooms/`,
    rows: (body) =>
      (body as Room[]).map((r) => ({
        id: String(r.id), name: r.name, capacity: String(r.capacity), opens: r.opens_at, closes: r.closes_at, active: state(r.is_active),
      })),
    write: {
      toBody: (d) => ({
        name: d.name.trim(), capacity: Number(d.capacity), opens_at: d.opens, closes_at: d.closes, is_active: d.active !== "Inactivo",
      }),
    },
  },
  actividades: {
    path: (gym) => `staff/gyms/${gym}/activities/`,
    needsPlans: true,
    rows: (body, ctx) =>
      (body as Activity[]).map((a) => ({
        id: String(a.id), name: a.name, instructor: a.instructor, minutes: String(a.minutes), capacity: String(a.capacity),
        who: a.plan_ids.length ? "Solo algunos planes" : "Todos los planes",
        ...(a.plan_ids.length ? { plans: a.plan_ids.map((id) => ctx.plans.find((p) => p.id === id)?.name ?? `Plan ${id}`).join(", ") } : {}),
        active: state(a.is_active),
      })),
    write: {
      toBody: (d, ctx) => {
        const names = d.who === "Solo algunos planes" ? d.plans.split(",").map((n) => n.trim()).filter(Boolean) : [];
        const ids: number[] = [];
        for (const name of names) {
          const plan = ctx.plans.find((p) => p.name.toLowerCase() === name.toLowerCase());
          if (!plan) return `No existe el plan «${name}». Escríbelo como aparece en Planes.`;
          ids.push(plan.id);
        }
        if (d.who === "Solo algunos planes" && !ids.length) return "Indica al menos un plan.";
        return {
          name: d.name.trim(), instructor: d.instructor.trim(), minutes: Number(d.minutes), capacity: Number(d.capacity),
          plan_ids: ids, is_active: d.active !== "Inactivo",
        };
      },
    },
  },
  cobranza: {
    path: (gym) => `staff/gyms/${gym}/payments/`,
    rows: (body) =>
      ((body as { rows?: PaymentRow[] }).rows ?? []).map((p) => ({
        name: p.folio ?? `Cargo ${p.charge_id}`,
        member: p.member,
        concept: CONCEPTS[p.concept] ?? p.concept,
        amount: p.amount,
        fee: dash(p.fee),
        net: dash(p.net),
        status: p.status,
        date: (p.paid_at ?? p.due_date).slice(0, 10),
      })),
  },
  riesgo: {
    path: (gym) => `staff/gyms/${gym}/billing/risk/`,
    rows: (body) =>
      (body as RiskRow[]).map((r) => ({
        name: r.name,
        status: r.status === "grace" ? "En gracia" : "Suspendido",
        owes: `$${r.owes}`,
        ...(r.grace_until ? { grace_until: r.grace_until } : {}),
        ...(r.reconnection_deadline ? { reconnection_deadline: r.reconnection_deadline } : {}),
      })),
  },
  reportes: {
    path: (gym) => `staff/gyms/${gym}/reports/`,
    note: "Últimos 7 días.",
    rows: (body) =>
      (body as ReportRow[]).map((r) => ({
        name: r.date,
        accesses: String(r.accesses),
        rejected: String(r.rejected),
        new_members: String(r.new_members),
        income: r.income,
        status: "Registrado",
      })).reverse(),
  },
  auditoria: {
    path: () => "staff/audit/",
    note: "Las 50 acciones más recientes.",
    rows: (body) =>
      ((body as { rows?: AuditRow[] }).rows ?? []).map((a) => ({
        name: a.action,
        scope: a.gym_id ? `Sucursal ${a.gym_id}` : "Organización",
        actor: a.actor,
        reason: a.reason ?? "Sin motivo",
        date: a.at,
        status: "Registrado",
      })),
  },
};
