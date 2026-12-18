"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

import type { StaffGym } from "@/lib/api/types";
import { branchHref } from "@/lib/navigation";
import { useStaffApi } from "../staff-api";

// Sucursales que puede ver la cuenta (GET /api/staff/gyms/), compartidas por el menú, el
// selector y las páginas de sucursal. También recuerda la última sucursal usada (docs/12 §4.2).

const LAST_BRANCH_KEY = "admin-branch";

export function rememberBranch(gymId: number) {
  try {
    localStorage.setItem(LAST_BRANCH_KEY, String(gymId));
  } catch {}
}

export function lastBranch(): number | null {
  try {
    const value = Number(localStorage.getItem(LAST_BRANCH_KEY));
    return Number.isInteger(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

// focus: sucursal de la pantalla actual cuando la ruta no la trae (ficha de socio, NAV-01, doc 15).
type Branches = { gyms: StaffGym[] | null; error: boolean; reload: () => void; focus: number | null; setFocus: (gymId: number | null) => void };
const BranchesContext = createContext<Branches>({ gyms: null, error: false, reload: () => {}, focus: null, setFocus: () => {} });
export const useBranches = () => useContext(BranchesContext);
export const useBranch = (gymId: number) => useBranches().gyms?.find((gym) => gym.id === gymId) ?? null;

export function BranchesProvider({ enabled, children }: { enabled: boolean; children: React.ReactNode }) {
  const api = useStaffApi();
  const [gyms, setGyms] = useState<StaffGym[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [focus, setFocus] = useState<number | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    api<StaffGym[]>("staff/gyms/")
      .then(({ res, body }) => {
        if (!current) return;
        if (!res.ok || !Array.isArray(body)) throw new Error();
        setGyms(body);
        setError(false);
      })
      .catch(() => current && setError(true));
    return () => {
      current = false;
    };
  }, [api, enabled, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return <BranchesContext.Provider value={{ gyms, error, reload, focus, setFocus }}>{children}</BranchesContext.Provider>;
}

// Rutas anteriores (/admin/socios?gym=, /admin/modulos/x?gym=, /admin/gimnasios/{id}) → la nueva.
// Elige la sucursal pedida, la última usada o la primera asignada.
export function useTargetBranch(allowed: { id: number }[]): number | null {
  const requested = Number(useSearchParams().get("gym"));
  const ids = allowed.map((gym) => gym.id);
  if (ids.includes(requested)) return requested;
  const last = lastBranch();
  if (last && ids.includes(last)) return last;
  return ids[0] ?? null;
}

export function Redirect({ to }: { to: string | null }) {
  const router = useRouter();
  useEffect(() => {
    if (to) router.replace(to);
  }, [to, router]);
  if (!to) return <p className="notice max-w-3xl">Tu usuario no tiene una sucursal asignada. Pide ayuda al propietario.</p>;
  return <p role="status" className="muted">Cargando…</p>;
}

export const toBranch = (gymId: number | null, section?: string, tab?: string) => (gymId ? branchHref(gymId, section, tab) : null);

// La ficha de un socio pertenece a su sucursal: el menú, el selector y "Volver" usan esa sucursal
// (si la cuenta puede verla), no la última visitada (NAV-01, doc 15).
export function useMemberBranch(gymId: number | null | undefined) {
  const { gyms, setFocus } = useBranches();
  const allowed = gymId != null && Boolean(gyms?.some((g) => g.id === gymId));
  useEffect(() => {
    if (!allowed) return;
    rememberBranch(gymId!);
    setFocus(gymId!);
    return () => setFocus(null);
  }, [allowed, gymId, setFocus]);
  return allowed ? gymId! : null;
}

// Regreso al directorio con la búsqueda y el filtro que tenía (NAV-04). Solo rutas del directorio.
const DIRECTORY_KEY = "admin-directory-return";
export function rememberDirectory(url: string) {
  try {
    sessionStorage.setItem(DIRECTORY_KEY, url);
  } catch {}
}
export function directoryHref(gymId: number | null): string {
  if (!gymId) return "/admin";
  const base = branchHref(gymId, "socios");
  try {
    const saved = sessionStorage.getItem(DIRECTORY_KEY);
    if (saved && (saved === base || saved.startsWith(`${base}?`))) return saved;
  } catch {}
  return base;
}

