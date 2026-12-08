"use client";

import { UserButton } from "@clerk/nextjs";
import { LogOut } from "lucide-react";

import { useAppSession } from "../session-context";

// Botón de sesión de GymPartner: el de Clerk con sesión real; en la demo local, salir de la demo
// (Clerk no está montado y su botón fallaría).
export default function SessionButton() {
  const { mode, signOut } = useAppSession();
  if (mode === "real") return <UserButton />;
  return (
    <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-neutral-500 px-3 text-sm font-semibold" onClick={signOut}>
      <LogOut size={16} aria-hidden />
      Salir
    </button>
  );
}
