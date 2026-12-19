import type { StaffMember } from "../app/admin/staff-api";
import { gymSetupState } from "./handlers";
import { activeScenario, gymScenarioName, isEstablished } from "./scenarios";
import { createdGyms } from "./created-gyms";
import catalogo from "./fixtures/staff-gyms/catalogo.json";

// "Mundo" simulado: datos coherentes con el modo del panel de mocks y con el estado de cada sucursal.
// - Sucursal en operación (activa): socios, accesos, pagos, clases, áreas… con datos de ejemplo.
// - Sucursal en preparación (borrador): todo vacío (D-53, D-64), sin socios ni movimientos.
// Los datos se generan igual cada vez (semilla por sucursal) y los cambios se guardan en este navegador.

type Row = Record<string, string>;

const gymName = (gymId: number) =>
  [...catalogo, ...createdGyms()].find((g) => g.id === gymId)?.name ?? `Sucursal ${gymId}`;

export const gymActive = (gymId: number) => isEstablished(gymId) || gymSetupState(gymId) === "active";

// Generador pseudoaleatorio con semilla: los mismos datos en cada recarga.
function random(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const pick = <T,>(r: () => number, list: T[]) => list[Math.floor(r() * list.length)];
const pad = (n: number) => String(n).padStart(2, "0");
const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const iso = (offsetDays: number, hour = 10) => `${day(offsetDays)}T${pad(hour)}:00:00Z`;

const FIRST = ["Ana", "Luis", "María", "Jorge", "Sofía", "Diego", "Valeria", "Carlos", "Fernanda", "Ricardo", "Daniela", "Miguel", "Paola", "Andrés", "Lucía", "Héctor", "Camila", "Rodrigo", "Ximena", "Emilio"];
const LAST = ["García", "Hernández", "López", "Martínez", "González", "Pérez", "Rodríguez", "Sánchez", "Ramírez", "Torres", "Flores", "Rivera", "Gómez", "Díaz", "Cruz", "Morales", "Ortiz", "Reyes", "Castillo", "Jiménez"];

// ---------- Socios ----------

const MEMBERS_PREFIX = "mock:members:";
const membersKey = (gymId: number) => `${MEMBERS_PREFIX}${activeScenario("me")}:${gymScenarioName("gym-setup", gymId)}:${gymId}`;

function generateMembers(gymId: number): StaffMember[] {
  if (!gymActive(gymId)) return [];
  const r = random(gymId * 7919);
  const gym = { id: gymId, name: gymName(gymId) };
  return Array.from({ length: 48 }, (_, i) => {
    const first = pick(r, FIRST);
    const last = pick(r, LAST);
    const id = gymId * 1000 + i + 1;
    const status: StaffMember["verification_status"] = i % 8 === 3 ? "pending" : i === 17 || i === 41 ? "rejected" : "verified";
    // Los pendientes se registraron hace pocos días; los demás, en el último año.
    const created = status === "pending" ? -1 - (i % 5) : -Math.floor(r() * 300) - 7;
    const docs: StaffMember["documents"] =
      status === "verified" || status === "rejected"
        ? [
            { id: id * 10 + 1, kind: "photo", created_at: iso(created) },
            { id: id * 10 + 2, kind: "ine_front", created_at: iso(created) },
            { id: id * 10 + 3, kind: "ine_back", created_at: iso(created) },
          ]
        : i % 16 === 3
          ? [{ id: id * 10 + 1, kind: "photo", created_at: iso(created) }]
          : [];
    // Generador aparte para no cambiar los nombres y datos que ya salían en la demo.
    const rb = random(id * 31);
    const birth = `${1975 + Math.floor(rb() * 30)}-${pad(1 + Math.floor(rb() * 12))}-${pad(1 + Math.floor(rb() * 28))}`;
    return {
      member_id: id,
      gym,
      name: `${first} ${last}`,
      first_name: first,
      last_name: last,
      birth_date: birth,
      email: `${first}.${last}${i}`.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "") + "@correo.example",
      phone: `33${String(10000000 + Math.floor(r() * 89999999))}`,
      verification_status: status,
      verified_at: status === "verified" ? iso(created + 1) : null,
      rejected_at: status === "rejected" ? iso(created + 1) : null,
      rejection_reason: status === "rejected" ? "no_coincide" : "",
      created_at: iso(created),
      documents: docs,
      missing_documents: missingDocuments(docs),
    };
  });
}

export function missingDocuments(docs: StaffMember["documents"]): StaffMember["missing_documents"] {
  const kinds = new Set(docs.map((d) => d.kind));
  const missing: StaffMember["missing_documents"] = [];
  if (!kinds.has("photo")) missing.push("photo");
  if (!kinds.has("passport") && !(kinds.has("ine_front") && kinds.has("ine_back"))) missing.push("identification");
  return missing;
}

export function membersOf(gymId: number): StaffMember[] {
  try {
    const saved = localStorage.getItem(membersKey(gymId));
    if (saved) return JSON.parse(saved);
  } catch {}
  return generateMembers(gymId);
}

export function saveMember(member: StaffMember) {
  const list = membersOf(member.gym.id).map((m) => (m.member_id === member.member_id ? member : m));
  try {
    localStorage.setItem(membersKey(member.gym.id), JSON.stringify(list));
  } catch {}
}

// Alta en mostrador simulada: se agrega al directorio de la sucursal con el siguiente id.
export function addMember(gymId: number, data: Omit<StaffMember, "member_id">): StaffMember {
  const list = membersOf(gymId);
  const member = { ...data, member_id: Math.max(gymId * 1000, ...list.map((m) => m.member_id)) + 1 };
  try {
    localStorage.setItem(membersKey(gymId), JSON.stringify([...list, member]));
  } catch {}
  return member;
}

export function findMember(memberId: number): StaffMember | null {
  return membersOf(Math.floor(memberId / 1000)).find((m) => m.member_id === memberId) ?? null;
}

export const memberCounts = (gymId: number) => {
  const list = membersOf(gymId);
  return { members: list.length, pending_verification: list.filter((m) => m.verification_status === "pending").length };
};

// ---------- Datos de las pantallas en vista previa (lib/demo-data) ----------

const TIMES = ["06:12", "06:40", "07:05", "07:31", "08:02", "08:47", "09:15", "10:20", "12:05", "13:40", "17:58", "18:22", "18:45", "19:10", "20:03"];

function branchRows(moduleId: string, gymId: number): Row[] {
  const r = random(gymId * 104729 + moduleId.length);
  const people = membersOf(gymId).map((m) => m.name);
  const person = () => pick(r, people.length ? people : ["Socio"]);
  switch (moduleId) {
    case "areas":
      return [
        { name: "Gym", schedule: "Abierta 24 horas", access: "Todos los planes", active: "Activo" },
        { name: "Alberca", schedule: "Mismo horario todos los días", opens: "07:00", closes: "21:00", access: "Todos los planes", active: "Activo" },
        { name: "Sauna y vapor", schedule: "Mismo horario todos los días", opens: "09:00", closes: "22:00", access: "Solo algunos planes", plans: "Plan Premium", active: "Activo" },
        { name: "Regaderas", schedule: "Abierta 24 horas", access: "Todos los planes", active: "Activo" },
      ];
    case "cierres":
      return [{ name: "Alberca", start: `${day(5)}T07:00`, end: `${day(6)}T21:00`, emergency: "No", reason: "Mantenimiento de filtros", status: "Programado" }];
    case "motivos":
      return [
        { name: "La persona no coincide con la identificación", type: "Rechazo de identidad", active: "Activo" },
        { name: "Agresión a personal o socios", type: "Rescisión", active: "Activo" },
        { name: "Lector sin respuesta", type: "Apertura remota", active: "Activo" },
        { name: "Socio sin celular", type: "Entrada manual", active: "Activo" },
      ];
    case "conceptos":
      return [
        { name: "Reposición de tarjeta", type: "Tarjeta perdida", amount: "150", active: "Activo" },
        { name: "Renta de toalla", type: "Otro", amount: "30", active: "Activo" },
      ];
    case "reembolsos":
      return [{ name: "Revocación en 10 días hábiles sin haber usado el gimnasio", pct_enrollment: "100", pct_monthly: "100", pct_one_time: "100", days: "10", day_type: "Días hábiles", authorized_role: "Propietario" }];
    case "tarjetas":
      return [
        { name: "MF-0012", person: "Pase de día · " + person(), movement: "Asignación", reason: "Pase de día", status: "Asignada" },
        { name: "MF-0007", person: "Pase de día · " + person(), movement: "Devolución", reason: "Fin del día", status: "Disponible" },
        { name: "MF-0003", person: "Pase de día · " + person(), movement: "No devuelta", reason: "No regresó al salir", status: "No devuelta" },
      ];
    case "accesos":
      return TIMES.map((time, i) => {
        const rejected = i % 5 === 2;
        return {
          name: person(),
          point: pick(r, ["Entrada principal", "Torniquete 2", "Alberca", "Sauna y vapor"]),
          date: `${day(0)} ${time}`,
          origin: pick(r, ["QR", "QR", "QR", "Tarjeta"]),
          status: rejected ? "Rechazado" : "Autorizado",
          ...(rejected ? { reason: pick(r, ["Pago pendiente", "Fuera del horario del área", "Identidad sin validar", "Plan sin acceso a esta área"]) } : {}),
        };
      }).reverse();
    case "cobranza":
      return Array.from({ length: 14 }, (_, i) => {
        const status = i % 6 === 4 ? "requires_action" : i % 9 === 7 ? "failed" : "paid";
        const amount = pick(r, [899, 899, 1299, 1299, 150]);
        const fee = Math.round(amount * 0.036 + 3);
        return {
          name: `F-${gymId}-${String(1200 + i).padStart(5, "0")}`,
          member: person(),
          concept: amount === 150 ? "Reposición de tarjeta" : "Mensualidad",
          amount: amount.toFixed(2),
          fee: status === "paid" ? fee.toFixed(2) : "—",
          net: status === "paid" ? (amount - fee).toFixed(2) : "—",
          status,
          date: day(-Math.floor(i / 2)),
        };
      });
    case "riesgo":
      return [
        { name: person(), status: "En gracia", grace_until: day(3), owes: "Mensualidad $899.00" },
        { name: person(), status: "En gracia", grace_until: day(5), owes: "Mensualidad $1,299.00" },
        { name: person(), status: "Suspendido", reconnection_deadline: day(40), owes: "Mensualidad $899.00 + reconexión" },
      ];
    case "reportes":
      return Array.from({ length: 7 }, (_, i) => ({
        name: day(-i),
        accesses: String(120 + Math.floor(r() * 90)),
        rejected: String(Math.floor(r() * 9)),
        new_members: String(Math.floor(r() * 4)),
        income: (8000 + Math.floor(r() * 9000)).toFixed(2),
        status: "Simulado",
      }));
    case "salones":
      return [
        { name: "Salón 1", capacity: "20", opens: "06:00", closes: "22:00", active: "Activo" },
        { name: "Estudio de spinning", capacity: "15", opens: "06:00", closes: "21:00", active: "Activo" },
      ];
    case "actividades":
      return [
        { name: "Yoga", instructor: "Ana Torres", minutes: "60", capacity: "18", who: "Todos los planes", active: "Activo" },
        { name: "Spinning", instructor: "Luis Pérez", minutes: "45", capacity: "15", who: "Todos los planes", active: "Activo" },
        { name: "Box", instructor: "Carla Ruiz", minutes: "60", capacity: "12", who: "Solo algunos planes", plans: "Plan Premium", active: "Activo" },
      ];
    case "clases":
      return sessions();
    case "auditoria":
      return audit(gymId);
    default:
      return [];
  }
}

// Clases de las últimas y próximas dos semanas: Yoga L-M-V 7:00, Spinning M-J 19:00, Box sábado 10:00.
function sessions(): Row[] {
  const plan = [
    { activity: "Yoga", room: "Salón 1", instructor: "Ana Torres", days: [1, 3, 5], time: "07:00", minutes: 60, capacity: 18, series: "serie-yoga" },
    { activity: "Spinning", room: "Estudio de spinning", instructor: "Luis Pérez", days: [2, 4], time: "19:00", minutes: 45, capacity: 15, series: "serie-spinning" },
    { activity: "Box", room: "Salón 1", instructor: "Carla Ruiz", days: [6], time: "10:00", minutes: 60, capacity: 12, series: "serie-box" },
  ];
  const rows: Row[] = [];
  for (let offset = -7; offset <= 14; offset++) {
    const date = day(offset);
    const weekday = ((new Date(`${date}T12:00:00`).getDay() + 6) % 7) + 1;
    for (const p of plan) {
      if (!p.days.includes(weekday)) continue;
      const [h, m] = p.time.split(":").map(Number);
      const end = h * 60 + m + p.minutes;
      rows.push({
        id: `${p.series}-${date}`,
        series: p.series,
        activity: p.activity,
        room: p.room,
        instructor: p.instructor,
        start: `${date}T${p.time}`,
        end: `${date}T${pad(Math.floor(end / 60))}:${pad(end % 60)}`,
        capacity: String(p.capacity),
        // Una clase cancelada de ejemplo la próxima semana.
        status: p.activity === "Spinning" && offset >= 5 && offset <= 6 ? "cancelled" : "scheduled",
      });
    }
  }
  return rows;
}

function audit(gymId: number | null): Row[] {
  const where = gymId ? gymName(gymId) : "Organización";
  return [
    { name: "Publicar contrato v2", scope: where, reason: "Actualización del anexo", date: iso(-3, 16), actor: "Francisco (propietario)", status: "Registrado" },
    { name: "Validar identidad", scope: where, reason: "INE revisada en mostrador", date: iso(-1, 9), actor: "Ana Martínez (recepción)", status: "Registrado" },
    { name: "Apertura remota", scope: where, reason: "Lector sin respuesta", date: iso(0, 7), actor: "Ana Martínez (recepción)", status: "Registrado" },
    { name: "Programar cambio de precio", scope: where, reason: "Ajuste anual", date: iso(-10, 12), actor: "Francisco (propietario)", status: "Registrado" },
  ];
}

const PLATFORM: Record<string, Row[]> = {
  organizaciones: [
    { name: "Bellwort", owner: "francisco@bellwort.example", gym_limit: "3", modules: "Todos", status: "Activo" },
    { name: "Gimnasio Demo", owner: "demo@ejemplo.example", gym_limit: "1", modules: "Básico", status: "Suspendido" },
  ],
  dispositivos: [
    { name: "GW-UNION-01", gym: "Bellwort · Unión", point: "Rack de recepción", type: "Gateway", status: "En línea · sincronizado hace 2 min" },
    { name: "QR-UNION-01", gym: "Bellwort · Unión", point: "Entrada principal", type: "Lector QR", status: "En línea" },
    { name: "MF-UNION-01", gym: "Bellwort · Unión", point: "Entrada principal", type: "Lector MIFARE", status: "En línea" },
    { name: "QR-UNION-02", gym: "Bellwort · Unión", point: "Alberca", type: "Lector QR", status: "Sin respuesta desde hace 3 h" },
  ],
};

// Proveedor registrado en lib/demo-data: filas de una pantalla en vista previa según el modo.
// scope = id de sucursal, "org" o "platform". null = sin datos simulados para esa pantalla.
export function demoRows(moduleId: string, scope: string): Row[] | null {
  if (scope === "platform") return PLATFORM[moduleId] ?? null;
  if (scope === "org") {
    if (moduleId !== "auditoria") return null;
    const me = activeScenario("me");
    const ids = me === "owner-single-sin-gym" ? [] : [7, 8].filter(gymActive);
    return ids.length ? audit(null) : [];
  }
  const gymId = Number(scope);
  if (!Number.isInteger(gymId)) return null;
  return gymActive(gymId) ? branchRows(moduleId, gymId) : [];
}
