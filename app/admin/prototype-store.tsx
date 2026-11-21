"use client";
import { createContext, useContext, useState } from "react";
export type DemoRow = Record<string, string>;
type Store = { rows: Record<string, DemoRow[]>; setRows: (scope: string, rows: DemoRow[]) => void; audit: DemoRow[]; log: (scope: string, action: string, reason: string) => void };
const Context = createContext<Store | null>(null);
export function PrototypeProvider({ children }: { children: React.ReactNode }) {
  const [rows, updateRows] = useState<Record<string, DemoRow[]>>({});
  const [audit, setAudit] = useState<DemoRow[]>([]);
  return <Context.Provider value={{ rows, setRows: (scope, items) => updateRows(current => ({ ...current, [scope]: items })), audit, log: (scope, action, reason) => setAudit(current => [{ name: action, scope, reason, date: new Date().toISOString(), actor: "Usuario de la vista previa", status: "Simulación local" }, ...current]) }}>{children}</Context.Provider>;
}
export function usePrototype() { const store = useContext(Context); if (!store) throw new Error("PrototypeProvider requerido"); return store; }
