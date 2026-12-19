// Módulos de solo lectura del portal que leen del backend real (docs/api/openapi.yaml). Cada lector
// arma la ruta y convierte la respuesta a las filas que ya pinta el módulo (misma forma que mocks/world.ts).
// Con mocks activos (demoRows) no se usan.
export type LiveRow = Record<string, string>;
export type LiveContext = { plans: { id: number; name: string }[]; areas: { id: number; name: string }[] };
// write: alta (POST a `path`) y edición (PUT a `path{id}/` con el cuerpo completo). toBody regresa el
// cuerpo o un texto con el motivo por el que no se puede enviar.
type Reader = {
  path: (gymId: string) => string;
  rows: (body: unknown, ctx: LiveContext) => LiveRow[];
  note?: string;
  needs?: ("plans" | "areas")[];
  write?: { toBody: (draft: LiveRow, ctx: LiveContext) => Record<string, unknown> | string; createOnly?: boolean };
  // Acción destructiva por fila (POST sin cuerpo a `path`), con confirmación en dos pasos.
  cancel?: { path: (gymId: string, id: string) => string; label: string; confirm: string; hidden: (row: LiveRow) => boolean };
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
const planIds = (names: string, ctx: LiveContext): number[] | string => {
  const ids: number[] = [];
  for (const name of names.split(",").map((n) => n.trim()).filter(Boolean)) {
    const plan = ctx.plans.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (!plan) return `No existe el plan «${name}». Escríbelo como aparece en Planes.`;
    ids.push(plan.id);
  }
  return ids;
};
const planNames = (ids: number[], ctx: LiveContext) => ids.map((id) => ctx.plans.find((p) => p.id === id)?.name ?? `Plan ${id}`).join(", ");

// Horario por día en texto: «Lunes a viernes 06:00–22:00; sábado y domingo 08:00–14:00».
const DAYS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
const dayNumber = (word: string) => {
  const w = word.trim().toLowerCase().replace("miercoles", "miércoles").replace("sabado", "sábado");
  const i = DAYS.indexOf(w);
  return i < 0 ? null : i + 1;
};
const parseDays = (text: string): number[] | null => {
  const range = text.trim().toLowerCase().match(/^(\S+) a (\S+)$/);
  if (range) {
    const [from, to] = [dayNumber(range[1]), dayNumber(range[2])];
    if (!from || !to || from > to) return null;
    return Array.from({ length: to - from + 1 }, (_, i) => from + i);
  }
  const out = text.split(/,| y /).map((d) => dayNumber(d));
  return out.length && out.every((d): d is number => d !== null) ? out : null;
};
const hhmm = (h: string, m: string) => `${h.padStart(2, "0")}:${m}`;
type AreaDay = { weekday: number; opens: string; closes: string };
const parseWeekly = (text: string): AreaDay[] | string => {
  const days: AreaDay[] = [];
  for (const part of text.split(/[;\n]/).map((s) => s.trim()).filter(Boolean)) {
    const m = part.match(/^(.*?)\s+(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})$/);
    const weekdays = m ? parseDays(m[1]) : null;
    if (!m || !weekdays) return `No entendimos «${part}». Usa el formato «Lunes a viernes 06:00–22:00; sábado y domingo 08:00–14:00».`;
    for (const weekday of weekdays) {
      if (days.some((d) => d.weekday === weekday)) return `El ${DAYS[weekday - 1]} aparece dos veces.`;
      days.push({ weekday, opens: hhmm(m[2], m[3]), closes: hhmm(m[4], m[5]) });
    }
  }
  return days.length ? days.sort((a, b) => a.weekday - b.weekday) : "Indica el horario de cada día.";
};
const formatWeekly = (days: AreaDay[]) => {
  const runs: AreaDay[][] = [];
  for (const d of [...days].sort((a, b) => a.weekday - b.weekday)) {
    const last = runs[runs.length - 1];
    const prev = last?.[last.length - 1];
    if (prev && prev.weekday + 1 === d.weekday && prev.opens === d.opens && prev.closes === d.closes) last.push(d);
    else runs.push([d]);
  }
  const name = (n: number) => DAYS[n - 1][0].toUpperCase() + DAYS[n - 1].slice(1);
  return runs.map((r) => {
    const label = r.length === 1 ? name(r[0].weekday) : r.length === 2 ? `${name(r[0].weekday)} y ${DAYS[r[1].weekday - 1]}` : `${name(r[0].weekday)} a ${DAYS[r[r.length - 1].weekday - 1]}`;
    return `${label} ${r[0].opens}–${r[0].closes}`;
  }).join("; ");
};
type Area = { id: number; name: string; open_24h: boolean; is_active: boolean; plan_ids: number[]; days: AreaDay[] };
type Closure = { id: number; area_id: number | null; area: string | null; start: string; end: string; emergency: boolean; reason: string; cancelled: boolean };
const PCTS = ["pct_enrollment", "pct_monthly", "pct_one_time", "pct_maintenance", "pct_loose"];
const REASON_USES: Record<string, string> = {
  "Rechazo de identidad": "identity_rejection", "Rescisión": "rescission", "Apertura remota": "remote_open", "Entrada manual": "manual_entry",
};
const WHOLE_GYM = "Toda la sucursal";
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
  areas: {
    path: (gym) => `staff/gyms/${gym}/access-areas/`,
    needs: ["plans"],
    rows: (body, ctx) =>
      (body as Area[]).map((a) => {
        const same = a.days.length === 7 && a.days.every((d) => d.opens === a.days[0].opens && d.closes === a.days[0].closes);
        return {
          id: String(a.id), name: a.name,
          schedule: a.open_24h ? "Abierta 24 horas" : same ? "Mismo horario todos los días" : "Horario distinto por día",
          ...(!a.open_24h && same ? { opens: a.days[0].opens, closes: a.days[0].closes } : {}),
          ...(!a.open_24h && !same ? { weekly: formatWeekly(a.days) } : {}),
          access: a.plan_ids.length ? "Solo algunos planes" : "Todos los planes",
          ...(a.plan_ids.length ? { plans: planNames(a.plan_ids, ctx) } : {}),
          active: state(a.is_active),
        };
      }),
    write: {
      toBody: (d, ctx) => {
        const ids = d.access === "Solo algunos planes" ? planIds(d.plans, ctx) : [];
        if (typeof ids === "string") return ids;
        if (d.access === "Solo algunos planes" && !ids.length) return "Indica al menos un plan.";
        let days: AreaDay[] = [];
        if (d.schedule === "Mismo horario todos los días") days = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, opens: d.opens, closes: d.closes }));
        else if (d.schedule === "Horario distinto por día") {
          const parsed = parseWeekly(d.weekly ?? "");
          if (typeof parsed === "string") return parsed;
          days = parsed;
        }
        return { name: d.name.trim(), open_24h: d.schedule === "Abierta 24 horas", days, plan_ids: ids, is_active: d.active !== "Inactivo" };
      },
    },
  },
  cierres: {
    path: (gym) => `staff/gyms/${gym}/closures/`,
    needs: ["areas"],
    rows: (body) =>
      (body as Closure[]).map((c) => ({
        id: String(c.id), name: c.area ?? WHOLE_GYM, start: c.start, end: c.end, emergency: c.emergency ? "Sí" : "No",
        reason: c.reason, status: c.cancelled ? "Cancelado" : "Programado",
      })),
    write: {
      createOnly: true,
      toBody: (d, ctx) => {
        const wanted = d.name.trim().toLowerCase();
        const whole = ["toda la sucursal", "sucursal", "sucursal completa"].includes(wanted);
        const area = ctx.areas.find((a) => a.name.toLowerCase() === wanted);
        if (!whole && !area) return `No existe el área «${d.name.trim()}». Escribe el nombre de un área o «${WHOLE_GYM}».`;
        return { area_id: whole ? null : area!.id, start: d.start, end: d.end, emergency: d.emergency === "Sí", reason: d.reason.trim() };
      },
    },
    cancel: {
      path: (gym, id) => `staff/gyms/${gym}/closures/${id}/cancel/`,
      label: "Cancelar cierre", confirm: "Confirmar cancelación", hidden: (row) => row.status === "Cancelado",
    },
  },
  conceptos: {
    path: (gym) => `staff/gyms/${gym}/charge-concepts/`,
    rows: (body) =>
      (body as { id: number; name: string; kind: string; amount: string; is_active: boolean }[]).map((c) => ({
        id: String(c.id), name: c.name, type: c.kind === "lost_card" ? "Tarjeta perdida" : "Otro", amount: c.amount, active: state(c.is_active),
      })),
    write: {
      toBody: (d) => ({
        name: d.name.trim(), kind: d.type === "Tarjeta perdida" ? "lost_card" : "other", amount: d.amount, is_active: d.active !== "Inactivo",
      }),
    },
  },
  reembolsos: {
    path: (gym) => `staff/gyms/${gym}/refund-cases/`,
    rows: (body) =>
      (body as Record<string, unknown>[]).map((c) => ({
        id: String(c.id), name: String(c.name), days: String(c.days),
        day_type: c.day_type === "business" ? "Días hábiles" : "Días naturales",
        authorized_role: c.authorized_role === "manager" ? "Gerente" : "Propietario",
        ...Object.fromEntries(PCTS.map((k) => [k, c[k] == null ? "" : String(c[k])])),
        active: state(c.is_active as boolean),
      })),
    write: {
      toBody: (d) => ({
        name: d.name.trim(), days: Number(d.days),
        day_type: d.day_type === "Días hábiles" ? "business" : "calendar",
        authorized_role: d.authorized_role === "Gerente" ? "manager" : "owner",
        ...Object.fromEntries(PCTS.map((k) => [k, d[k] ? Number(d[k]) : null])),
        is_active: d.active !== "Inactivo",
      }),
    },
  },
  motivos: {
    path: (gym) => `staff/gyms/${gym}/reason-codes/`,
    rows: (body) =>
      (body as { id: number; name: string; use: string; is_active: boolean }[]).map((r) => ({
        id: String(r.id), name: r.name, type: Object.entries(REASON_USES).find(([, v]) => v === r.use)?.[0] ?? r.use, active: state(r.is_active),
      })),
    write: {
      toBody: (d) => ({ name: d.name.trim(), use: REASON_USES[d.type] ?? d.type, is_active: d.active !== "Inactivo" }),
    },
  },
  actividades: {
    path: (gym) => `staff/gyms/${gym}/activities/`,
    needs: ["plans"],
    rows: (body, ctx) =>
      (body as Activity[]).map((a) => ({
        id: String(a.id), name: a.name, instructor: a.instructor, minutes: String(a.minutes), capacity: String(a.capacity),
        who: a.plan_ids.length ? "Solo algunos planes" : "Todos los planes",
        ...(a.plan_ids.length ? { plans: planNames(a.plan_ids, ctx) } : {}),
        active: state(a.is_active),
      })),
    write: {
      toBody: (d, ctx) => {
        const ids = d.who === "Solo algunos planes" ? planIds(d.plans, ctx) : [];
        if (typeof ids === "string") return ids;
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
