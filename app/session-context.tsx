"use client";

import { createContext, useContext } from "react";

import type { DemoSession } from "@/lib/demo-profiles";

// Sesión común para las pantallas (docs/14 §4). Las pantallas no llaman a Clerk directamente:
// el adaptador real usa Clerk y el de la demo local es una sesión simulada sin claves ni tokens.
export type AppSession = {
  mode: "real" | "demo";
  // Base de la API: el backend configurado o el prefijo local de la demo.
  apiBase: string;
  getToken: () => Promise<string | null>;
  signOut: () => void;
  // La API respondió 401.
  onUnauthorized: () => void;
  demo: DemoSession | null;
  // La sesión ya cargó y hay usuario (Clerk: isLoaded && isSignedIn; demo: siempre).
  ready: boolean;
  // Datos del proveedor de identidad para precargar formularios (GymPartner); null en la demo.
  identity: { firstName: string; lastName: string; phone: string } | null;
};

const SessionContext = createContext<AppSession | null>(null);

export const SessionProvider = SessionContext.Provider;

export function useAppSession(): AppSession {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useAppSession fuera de SessionProvider");
  return session;
}

// Para componentes que también se usan fuera de una sesión (por ejemplo, el arranque de mocks).
export const useSessionMode = () => useContext(SessionContext)?.mode ?? "real";
