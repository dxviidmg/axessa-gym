"use client";

import { useSyncExternalStore } from "react";
import { UserButton, useUser } from "@clerk/nextjs";
import { Lock, LockOpen, LogOut } from "lucide-react";

import { useAppSession } from "../session-context";
import { appLockEnabled, deviceHasPasskey, setAppLockEnabled, subscribeAppLock } from "@/lib/passkeys";

// Botón de sesión de GymPartner: el de Clerk con sesión real; en la demo local, salir de la demo
// (Clerk no está montado y su botón fallaría).
export default function SessionButton() {
  const { mode, signOut } = useAppSession();
  if (mode === "real") return <AccountButton />;
  return (
    <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-neutral-500 px-3 text-sm font-semibold" onClick={signOut}>
      <LogOut size={16} aria-hidden />
      Salir
    </button>
  );
}

const lockedOff = () => false;

// Con la huella activada en este teléfono, el menú de la cuenta permite dejar de pedirla al abrir la
// app (la sesión abierta entra sola) o volver a pedirla.
function AccountButton() {
  const { user } = useUser();
  const lockOn = useSyncExternalStore(subscribeAppLock, appLockEnabled, lockedOff);
  const hasPasskey = useSyncExternalStore(subscribeAppLock, () => !!user && deviceHasPasskey(user.id), lockedOff);
  if (!hasPasskey) return <UserButton />;
  return (
    <UserButton>
      <UserButton.MenuItems>
        <UserButton.Action
          label={lockOn ? "No pedir huella al abrir la app" : "Pedir huella al abrir la app"}
          labelIcon={lockOn ? <LockOpen size={16} aria-hidden /> : <Lock size={16} aria-hidden />}
          onClick={() => setAppLockEnabled(!lockOn)}
        />
      </UserButton.MenuItems>
    </UserButton>
  );
}
