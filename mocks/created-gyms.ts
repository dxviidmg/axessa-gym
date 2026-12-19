// Sucursales creadas con POST /api/staff/gyms/ durante la simulación. Se guardan en este
// navegador, por escenario de /api/me/, para que sigan ahí al recargar (la guía de
// configuración y el shell vuelven a pedir /api/me/). "Reiniciar datos" del panel las borra.

import type { Me, StaffGym } from "../lib/api/types";
import { activeScenario } from "./scenarios";

const PREFIX = "mock:created-gyms:";
const FIRST_ID = 101;

const key = () => `${PREFIX}${activeScenario("me")}`;

export function createdGyms(): StaffGym[] {
  try {
    return JSON.parse(localStorage.getItem(key()) ?? "[]") as StaffGym[];
  } catch {
    return [];
  }
}

export function saveCreatedGym(name: string): StaffGym {
  const gyms = createdGyms();
  const gym: StaffGym = { id: FIRST_ID + gyms.length, name, members: 0, pending_verification: 0 };
  try {
    localStorage.setItem(key(), JSON.stringify([...gyms, gym]));
  } catch {}
  return gym;
}

// Borra todo lo creado en la simulación (sucursales, políticas…): llaves "mock:" de datos,
// sin tocar los escenarios elegidos en el panel.
const DATA_PREFIXES = ["mock:team:", PREFIX, "mock:policies:", "mock:plans:", "mock:guests:", "mock:calendar:", "mock:legal:", "mock:class-settings:", "mock:members:", "mock:brand:", "mock:partner:", "mock:gym-details:"];

export function resetMockData() {
  try {
    Object.keys(localStorage)
      .filter((item) => DATA_PREFIXES.some((prefix) => item.startsWith(prefix)))
      .forEach((item) => localStorage.removeItem(item));
  } catch {}
}

// /api/me/ con las sucursales creadas: las agrega a staff.gyms y recalcula el paquete como lo
// haría el servidor (conteo, sucursal principal en modo single, si aún puede crear).
export function withCreatedGyms(me: Me): Me {
  const created = createdGyms();
  if (!created.length || !me.staff) return me;
  const gyms = [...me.staff.gyms, ...created.map(({ id, name }) => ({ id, name }))];
  const tenant = me.tenant && {
    ...me.tenant,
    gym_count: me.tenant.gym_count + created.length,
    primary_gym_id:
      me.tenant.primary_gym_id ?? (me.tenant.gym_management_mode === "single" ? created[0].id : null),
    can_create_gym: me.tenant.gym_limit === null || me.tenant.gym_count + created.length < me.tenant.gym_limit,
  };
  return { ...me, staff: { ...me.staff, gyms }, ...(tenant ? { tenant } : {}) };
}
