"use client";

import { useCallback } from "react";

import { useAppSession } from "../session-context";

// Transporte de GymPartner (docs/14 §13): con Clerk usa su token y el backend configurado; en la
// demo local usa el prefijo /__demo_api__ que solo responde el simulador.
export function useApi() {
  const { getToken, apiBase: API, onUnauthorized } = useAppSession();

  return useCallback(
    async (path: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      headers.set("Content-Type", "application/json");
      // Sin sesión (por ejemplo, al abrir una invitación) no se manda "Bearer null".
      const token = await getToken();
      if (token) headers.set("Authorization", `Bearer ${token}`);
      const res = await fetch(`${API}${path}`, {
        ...init,
        headers,
      });
      if (res.status === 401) {
        onUnauthorized();
        return new Promise<never>(() => {});
      }
      return { res, body: await res.json().catch(() => null) };
    },
    [getToken, API, onUnauthorized],
  );
}

export type Membership = {
  member_id: number;
  gym: { id: number; name: string };
  kind: string;
  status: string;
  verification_status: "pending" | "verified";
  subscription: { status: string; plan: string } | null;
  access: { allowed: boolean; reason: string; message: string };
  // Alta en mostrador sin terminar: plan que eligió en recepción.
  suggested_plan_id?: number | null;
};

export type Gym = {
  id: number;
  name: string;
  enrollment_fee: string;
  maintenance_fee: string;
  plans: { id: number; name: string; monthly_price: string; benefits: string[] }[];
  membership: Membership | null;
  // D-64: en preparación no se permite inscripción, compra, reserva ni acceso. El servidor también
  // lo bloquea; aquí solo se evita ofrecer acciones que no van a funcionar.
  setup_state?: "draft" | "active";
};

// Gimnasio al que el socio entra directo, sin pantalla de «elige tu gimnasio»: el único donde
// tiene membresía o, si no tiene ninguna, el único abierto a inscripciones. null = hay que elegir.
export function homeGym(gyms: Gym[]): number | null {
  const mine = gyms.filter((g) => g.membership);
  if (mine.length === 1) return mine[0].id;
  if (mine.length > 1) return null;
  const open = gyms.filter((g) => g.setup_state !== "draft");
  return open.length === 1 ? open[0].id : null;
}

export const mxn = (value: string | number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(
    Number(value),
  );
