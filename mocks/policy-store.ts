// Políticas de cobro creadas o editadas durante la simulación. Se guardan en este navegador
// por escenario y sucursal, encima de las del escenario elegido. "Reiniciar datos" las borra.

import type { BillingPolicy } from "../lib/api/types";
import { activeScenario } from "./scenarios";

export const POLICY_PREFIX = "mock:policies:";

const key = (gymId: number) => `${POLICY_PREFIX}${activeScenario("billing-policies")}:${gymId}`;

export function storedPolicies(gymId: number): BillingPolicy[] {
  try {
    return JSON.parse(localStorage.getItem(key(gymId)) ?? "[]") as BillingPolicy[];
  } catch {
    return [];
  }
}

// Lista final: las del escenario, reemplazadas o ampliadas con las guardadas.
export function mergedPolicies(base: BillingPolicy[], gymId: number): BillingPolicy[] {
  const stored = storedPolicies(gymId);
  const byId = new Map(base.map((policy) => [policy.id, policy]));
  for (const policy of stored) byId.set(policy.id, policy);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

export function savePolicy(gymId: number, policy: BillingPolicy) {
  const others = storedPolicies(gymId).filter((item) => item.id !== policy.id);
  try {
    localStorage.setItem(key(gymId), JSON.stringify([...others, policy]));
  } catch {}
}
