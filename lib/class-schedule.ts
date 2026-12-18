// Programación de clases (RN-75 a RN-78): una sesión es actividad + salón + fecha y hora.
// Funciones puras para la vista previa; el servidor debe repetir todas estas validaciones.

export type Room = { name: string; capacity: number; opens: string; closes: string };
export type Activity = { name: string; instructor: string; minutes: number; capacity: number };
export type Session = { id: string; series: string; activity: string; room: string; instructor: string; start: string; end: string; capacity: number; status: "scheduled" | "cancelled" };

export type ScheduleInput = {
  activity: Activity;
  room: Room;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  capacity: number;
  repeat: "once" | "weekly";
  weekdays: number[]; // 1 = lunes … 7 = domingo
  until: string; // YYYY-MM-DD, solo semanal
};

// Límite de la vista previa para no generar series sin fin.
export const MAX_SESSIONS = 200;

export const DAY_NAMES = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

const pad = (n: number) => String(n).padStart(2, "0");
const minutesOf = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const toTime = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

export const endTime = (time: string, minutes: number) => toTime(minutesOf(time) + minutes);

// Día de la semana con lunes = 1 … domingo = 7.
export const weekday = (date: string) => ((new Date(`${date}T12:00:00`).getDay() + 6) % 7) + 1;

const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Fechas en que se da la clase.
export function sessionDates(input: Pick<ScheduleInput, "date" | "repeat" | "weekdays" | "until">): string[] {
  if (input.repeat === "once") return [input.date];
  const dates: string[] = [];
  for (let day = input.date; day <= input.until && dates.length < MAX_SESSIONS; day = addDays(day, 1))
    if (input.weekdays.includes(weekday(day))) dates.push(day);
  return dates;
}

const overlap = (a: { start: string; end: string }, b: { start: string; end: string }) => a.start < b.end && b.start < a.end;

// Valida y genera las sesiones. Devuelve un mensaje para el owner si algo no cuadra.
export function planSessions(input: ScheduleInput, existing: Session[], series: string): { sessions: Session[] } | { error: string } {
  const { activity, room } = input;
  if (!input.date || !input.time) return { error: "Elige la fecha y la hora de inicio." };
  if (input.capacity < 1) return { error: "El cupo debe ser de al menos 1 persona." };
  if (input.capacity > room.capacity) return { error: `El cupo no puede superar el aforo de ${room.name} (${room.capacity} personas).` };
  const finish = endTime(input.time, activity.minutes);
  if (minutesOf(input.time) + activity.minutes > 24 * 60) return { error: "La clase terminaría después de medianoche." };
  if (input.time < room.opens || finish > room.closes)
    return { error: `${room.name} se puede usar de ${room.opens} a ${room.closes}; esta clase sería de ${input.time} a ${finish}.` };
  if (input.repeat === "weekly") {
    if (!input.weekdays.length) return { error: "Marca al menos un día de la semana." };
    if (!input.until || input.until < input.date) return { error: "La fecha final debe ser igual o posterior a la primera fecha." };
  }
  const dates = sessionDates(input);
  if (!dates.length) return { error: "Con esos días no hay ninguna fecha entre la primera fecha y la fecha final." };
  if (dates.length >= MAX_SESSIONS) return { error: `Son demasiadas clases para una sola serie (máximo ${MAX_SESSIONS - 1}). Elige una fecha final más cercana.` };

  const sessions = dates.map<Session>((day, index) => ({
    id: `${series}-${index + 1}`,
    series,
    activity: activity.name,
    room: room.name,
    instructor: activity.instructor,
    start: `${day}T${input.time}`,
    end: `${day}T${finish}`,
    capacity: input.capacity,
    status: "scheduled",
  }));
  const busy = existing.filter((s) => s.room === room.name && s.status === "scheduled");
  const clash = sessions.find((s) => busy.some((b) => overlap(s, b)));
  if (clash) {
    const other = busy.find((b) => overlap(clash, b))!;
    return { error: `${room.name} ya tiene ${other.activity} el ${formatDay(clash.start.slice(0, 10))} de ${other.start.slice(11)} a ${other.end.slice(11)}.` };
  }
  return { sessions };
}

// Estados comunes a todas las sucursales (D-64): Programada, Cancelada y Concluida.
// "Concluida" se muestra al pasar la hora de fin; el mecanismo definitivo lo confirma el servidor
// y no significa que se haya comprobado la asistencia.
export type SessionState = "scheduled" | "cancelled" | "concluded";
export const STATE_LABEL: Record<SessionState, string> = { scheduled: "Programada", cancelled: "Cancelada", concluded: "Concluida" };
export const sessionState = (s: Pick<Session, "status" | "end">, now: string): SessionState =>
  s.status === "cancelled" ? "cancelled" : s.end <= now ? "concluded" : "scheduled";

// Cancela una sesión o esa y las siguientes de su serie (RN-78).
export function cancelSessions(all: Session[], target: Session, scope: "one" | "following"): Session[] {
  return all.map((s) =>
    s.id === target.id || (scope === "following" && s.series === target.series && s.start >= target.start) ? { ...s, status: "cancelled" } : s,
  );
}

export function formatDay(date: string) {
  const d = new Date(`${date}T12:00:00`);
  return `${DAY_NAMES[weekday(date) - 1].toLowerCase()} ${d.getDate()} de ${["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"][d.getMonth()]}`;
}
